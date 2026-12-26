import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { Compass, LocateFixed, Minus, Plus, RotateCcw, X } from 'lucide-react';
import type {
  Angle,
  CityLocation,
  LocalSpaceRay,
  ParanCrossing,
  Planet,
  PlanetaryLine,
  SolarTerminatorResult,
  TimeSensitivityResult,
} from '../engine/types';
import {
  ANGLE_STYLES,
  getLineInterpretation,
  PLANET_GLYPHS,
} from '../data/interpretations';
import worldLandRaw from '../data/worldLand.json';
import worldLabelsRaw from '../data/worldLabels.json';
import nightLightsRaw from '../data/nightLights.json';
import {
  type AtlasMode,
  type AtlasProjection,
  type AtlasTheme,
  type JourneyArc,
  type LifeMapPin,
  buildCityMarkersGeoJSON,
  buildCompareArcGeoJSON,
  buildGraticuleGeoJSON,
  buildGroupLinesGeoJSON,
  buildJourneyArcsGeoJSON,
  buildLocalSpaceGeoJSON,
  buildNightLightsGeoJSON,
  buildParansGeoJSON,
  buildPlanetaryLinesGeoJSON,
  buildSensitivityGeoJSON,
  buildSolarTerminatorGeoJSON,
  buildTransitLinesGeoJSON,
  detectWebGLSupport,
  formatCoordinate,
  getThemePlanetColor,
  globeFrontDot,
  prefersReducedMotion,
  projectOrthographic,
  unprojectOrthographic,
} from './mapUtils';

export type { AtlasMode, AtlasProjection, AtlasTheme, JourneyArc, LifeMapPin };

const worldLand = worldLandRaw as unknown as FeatureCollection<Polygon | MultiPolygon>;

interface WorldLabelsData {
  oceans: { name: string; lat: number; lon: number }[];
  continents: { name: string; lat: number; lon: number }[];
  cities: { name: string; country: string; lat: number; lon: number; rank: 1 | 2 | 3 }[];
}

const worldLabels = worldLabelsRaw as unknown as WorldLabelsData;
const nightLights = nightLightsRaw as unknown as [number, number, number][];

export interface MapFocusCommand {
  nonce: number;
  kind: 'point' | 'bounds' | 'reset';
  lat?: number;
  lon?: number;
  zoom?: number;
  bounds?: [[number, number], [number, number]];
}

export interface AtlasCanvasProps {
  lines: PlanetaryLine[];
  partnerLines?: PlanetaryLine[] | null;
  groupLines?: { id: string; label?: string; color?: string; lines: PlanetaryLine[] }[];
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
  showMapControls?: boolean;
  showLineInspector?: boolean;
  rightInsetPx?: number;
  clickedPin?: { lat: number; lon: number; label?: string } | null;
}

interface HoverInfo {
  x: number;
  y: number;
  kind: 'line' | 'city' | 'paran';
  lineId?: string;
  planet?: Planet;
  angle?: Angle;
  cityLabel?: string;
  citySub?: string;
  paranLabel?: string;
  paranSub?: string;
}

interface ReticleBloomState {
  lat: number;
  lon: number;
  startTime: number;
  durationMs: number;
}

const ANGLE_LAYER_IDS = ['lines-mc', 'lines-ic', 'lines-asc', 'lines-dsc'] as const;

const THEME_PAINTS = {
  nocturne: {
    ocean: '#050914',
    land: '#111A2E',
    coastOuter: '#040812',
    coastOuterOpacity: 0.65,
    coast: '#CFA65B',
    coastOpacity: 0.44,
    graticuleMinor: '#CFA65B',
    graticuleMinorOpacity: 0.075,
    graticuleMajor: '#CFA65B',
    graticuleMajorOpacity: 0.17,
    nightShadow: '#02040B',
    nightShadowOpacity: 0.4,
    terminatorGlow: '#E8B767',
    terminatorLine: '#F2CC82',
    compareArc: '#F2ECE0',
    compareArcOpacity: 0.72,
    partnerColor: '#C9CDD4',
    pinBg: 'rgba(6, 11, 24, 0.88)',
    pinStroke: '#D4AE6A',
    pinCore: '#F5EFE2',
    selectedStroke: '#F5EFE2',
    selectedFill: 'rgba(245, 239, 226, 0.16)',
    glowOpacity: 0.22,
    sky: {
      'sky-color': 'rgba(3, 6, 14, 0)',
      'horizon-color': '#4B74B8',
      'sky-horizon-blend': 0.56,
      'atmosphere-blend': [
        'interpolate',
        ['linear'],
        ['zoom'],
        0,
        0.86,
        4.5,
        0.54,
        7,
        0,
      ],
    } as maplibregl.SkySpecification,
  },
  parchment: {
    ocean: '#E2D7C5',
    land: '#F8F2E8',
    coastOuter: '#B8A084',
    coastOuterOpacity: 0.44,
    coast: '#735B40',
    coastOpacity: 0.88,
    graticuleMinor: '#8C7356',
    graticuleMinorOpacity: 0.16,
    graticuleMajor: '#755A3B',
    graticuleMajorOpacity: 0.3,
    nightShadow: '#473928',
    nightShadowOpacity: 0.14,
    terminatorGlow: '#9C6B14',
    terminatorLine: '#875C1A',
    compareArc: '#8E3828',
    compareArcOpacity: 0.76,
    partnerColor: '#6D5D4E',
    pinBg: 'rgba(248, 242, 232, 0.96)',
    pinStroke: '#A63A2B',
    pinCore: '#A63A2B',
    selectedStroke: '#A63A2B',
    selectedFill: 'rgba(166, 58, 43, 0.15)',
    glowOpacity: 0.12,
    sky: {
      'sky-color': 'rgba(236, 226, 210, 0)',
      'horizon-color': '#D7C7AE',
      'sky-horizon-blend': 0.28,
      'atmosphere-blend': [
        'interpolate',
        ['linear'],
        ['zoom'],
        0,
        0.07,
        5,
        0.02,
        7,
        0,
      ],
    } as maplibregl.SkySpecification,
  },
} as const;

function computeResponsiveDefaultZoom(
  width: number,
  height: number,
  projection: AtlasProjection,
  mode: AtlasMode,
): number {
  const minDim = Math.min(width, height);
  if (projection === 'globe') {
    if (width < 520) return mode === 'arrival' ? 0.78 : 0.92;
    if (mode === 'arrival') {
      return minDim >= 820 ? 1.98 : 1.76;
    }
    return minDim >= 820 ? 2.02 : 1.8;
  }
  if (width < 520) return 0.58;
  return minDim >= 820 ? 1.32 : 1.12;
}

function createBaseMapStyle(
  graticuleData: ReturnType<typeof buildGraticuleGeoJSON>,
  nightLightsData: ReturnType<typeof buildNightLightsGeoJSON>,
  theme: AtlasTheme,
  projection: AtlasProjection,
  showNightLights: boolean,
): maplibregl.StyleSpecification {
  const p = THEME_PAINTS[theme];
  const emptyFC = { type: 'FeatureCollection' as const, features: [] };

  return {
    version: 8,
    name: 'MapYourStars Celestial Observatory V2',
    projection: { type: projection },
    sky: p.sky,
    sources: {
      graticule: { type: 'geojson', data: graticuleData },
      'world-land': { type: 'geojson', data: worldLand as GeoJSON.GeoJSON },
      'night-lights': { type: 'geojson', data: nightLightsData },
      'solar-night': { type: 'geojson', data: emptyFC },
      'solar-terminator': { type: 'geojson', data: emptyFC },
      'solar-subsolar': { type: 'geojson', data: emptyFC },
      'sensitivity-ribbons': { type: 'geojson', data: emptyFC },
      'sensitivity-lines': { type: 'geojson', data: emptyFC },
      'paran-lat-band': { type: 'geojson', data: emptyFC },
      'paran-points': { type: 'geojson', data: emptyFC },
      'local-space': { type: 'geojson', data: emptyFC },
      'transit-lines': { type: 'geojson', data: emptyFC },
      'partner-lines': { type: 'geojson', data: emptyFC },
      'group-lines': { type: 'geojson', data: emptyFC },
      'planetary-lines': { type: 'geojson', data: emptyFC },
      'journey-arcs': { type: 'geojson', data: emptyFC },
      'compare-arc': { type: 'geojson', data: emptyFC },
      'city-markers': { type: 'geojson', data: emptyFC },
    },
    layers: [
      {
        id: 'ocean-bg',
        type: 'background',
        paint: { 'background-color': p.ocean },
      },
      {
        id: 'graticule-minor',
        type: 'line',
        source: 'graticule',
        filter: ['==', ['get', 'kind'], 'minor'],
        paint: {
          'line-color': p.graticuleMinor,
          'line-opacity': p.graticuleMinorOpacity,
          'line-width': 0.65,
        },
      },
      {
        id: 'graticule-major',
        type: 'line',
        source: 'graticule',
        filter: ['==', ['get', 'kind'], 'major'],
        paint: {
          'line-color': p.graticuleMajor,
          'line-opacity': p.graticuleMajorOpacity,
          'line-width': 0.95,
        },
      },
      {
        id: 'land-fill',
        type: 'fill',
        source: 'world-land',
        paint: {
          'fill-color': p.land,
          'fill-opacity': 0.98,
        },
      },
      {
        id: 'land-coast-outer',
        type: 'line',
        source: 'world-land',
        paint: {
          'line-color': p.coastOuter,
          'line-opacity': p.coastOuterOpacity,
          'line-width': 2.2,
        },
      },
      {
        id: 'land-coast',
        type: 'line',
        source: 'world-land',
        paint: {
          'line-color': p.coast,
          'line-opacity': p.coastOpacity,
          'line-width': 0.85,
        },
      },
      {
        id: 'night-lights-halo',
        type: 'circle',
        source: 'night-lights',
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['get', 'intensity'],
            0.2,
            2.2,
            1.0,
            5.2,
          ],
          'circle-color': '#F3C368',
          'circle-blur': 1.0,
          'circle-opacity':
            theme === 'nocturne' && showNightLights
              ? ['interpolate', ['linear'], ['get', 'intensity'], 0.2, 0.08, 1.0, 0.28]
              : 0,
        },
      },
      {
        id: 'night-lights-core',
        type: 'circle',
        source: 'night-lights',
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['get', 'intensity'],
            0.2,
            0.7,
            1.0,
            1.7,
          ],
          'circle-color': '#FFEFC4',
          'circle-opacity':
            theme === 'nocturne' && showNightLights
              ? ['interpolate', ['linear'], ['get', 'intensity'], 0.2, 0.22, 1.0, 0.72]
              : 0,
        },
      },
      {
        id: 'solar-night-fill',
        type: 'fill',
        source: 'solar-night',
        paint: {
          'fill-color': p.nightShadow,
          'fill-opacity': p.nightShadowOpacity,
        },
      },
      {
        id: 'solar-terminator-glow',
        type: 'line',
        source: 'solar-terminator',
        paint: {
          'line-color': p.terminatorGlow,
          'line-opacity': 0.24,
          'line-width': 5.5,
          'line-blur': 3,
        },
      },
      {
        id: 'solar-terminator-line',
        type: 'line',
        source: 'solar-terminator',
        paint: {
          'line-color': p.terminatorLine,
          'line-opacity': 0.62,
          'line-width': 1.05,
          'line-dasharray': [3, 3],
        },
      },
      {
        id: 'sensitivity-ribbons-fill',
        type: 'fill',
        source: 'sensitivity-ribbons',
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': 0.11,
        },
      },
      {
        id: 'sensitivity-lines-glow',
        type: 'line',
        source: 'sensitivity-lines',
        paint: {
          'line-color': ['get', 'color'],
          'line-opacity': 0.14,
          'line-width': 4.2,
          'line-blur': 2,
        },
      },
      {
        id: 'sensitivity-lines-stroke',
        type: 'line',
        source: 'sensitivity-lines',
        paint: {
          'line-color': ['get', 'color'],
          'line-opacity': 0.34,
          'line-width': 1,
          'line-dasharray': [2, 3],
        },
      },
      {
        id: 'paran-lat-band-line',
        type: 'line',
        source: 'paran-lat-band',
        paint: {
          'line-color': theme === 'parchment' ? '#9C6B14' : '#E7C785',
          'line-opacity': 0.56,
          'line-width': 1.2,
          'line-dasharray': [5, 4],
        },
      },
      {
        id: 'local-space-glow',
        type: 'line',
        source: 'local-space',
        paint: {
          'line-color': ['get', 'color'],
          'line-opacity': 0.14,
          'line-width': 4.0,
          'line-blur': 2,
        },
      },
      {
        id: 'local-space-stroke',
        type: 'line',
        source: 'local-space',
        paint: {
          'line-color': ['get', 'color'],
          'line-opacity': 0.72,
          'line-width': 1.15,
          'line-dasharray': [3.5, 2.5],
        },
      },
      {
        id: 'transit-lines-glow',
        type: 'line',
        source: 'transit-lines',
        paint: {
          'line-color': ['get', 'color'],
          'line-opacity': 0.16,
          'line-width': 4.5,
          'line-blur': 2.5,
        },
      },
      {
        id: 'transit-lines-stroke',
        type: 'line',
        source: 'transit-lines',
        paint: {
          'line-color': ['get', 'color'],
          'line-opacity': 0.74,
          'line-width': 1.3,
          'line-dasharray': [2.2, 3.6],
        },
      },
      {
        id: 'partner-lines-stroke',
        type: 'line',
        source: 'partner-lines',
        paint: {
          'line-color': p.partnerColor,
          'line-opacity': 0.44,
          'line-width': 1.25,
          'line-dasharray': [2.5, 3.5],
        },
      },
      {
        id: 'group-lines-stroke',
        type: 'line',
        source: 'group-lines',
        paint: {
          'line-color': ['get', 'color'],
          'line-opacity': 0.45,
          'line-width': 1.2,
          'line-dasharray': [3, 3.5],
        },
      },
      {
        id: 'lines-glow',
        type: 'line',
        source: 'planetary-lines',
        paint: {
          'line-color': ['get', 'color'],
          'line-opacity': p.glowOpacity,
          'line-width': 6.4,
          'line-blur': 3.2,
        },
      },
      {
        id: 'lines-mc',
        type: 'line',
        source: 'planetary-lines',
        filter: ['==', ['get', 'angle'], 'MC'],
        paint: {
          'line-color': ['get', 'color'],
          'line-opacity': 0.92,
          'line-width': 2.05,
        },
      },
      {
        id: 'lines-ic',
        type: 'line',
        source: 'planetary-lines',
        filter: ['==', ['get', 'angle'], 'IC'],
        paint: {
          'line-color': ['get', 'color'],
          'line-opacity': 0.88,
          'line-width': 1.75,
          'line-dasharray': [1.7, 2.2],
        },
      },
      {
        id: 'lines-asc',
        type: 'line',
        source: 'planetary-lines',
        filter: ['==', ['get', 'angle'], 'ASC'],
        paint: {
          'line-color': ['get', 'color'],
          'line-opacity': 0.92,
          'line-width': 1.85,
          'line-dasharray': [6.0, 2.8],
        },
      },
      {
        id: 'lines-dsc',
        type: 'line',
        source: 'planetary-lines',
        filter: ['==', ['get', 'angle'], 'DSC'],
        paint: {
          'line-color': ['get', 'color'],
          'line-opacity': 0.9,
          'line-width': 1.75,
          'line-dasharray': [7.5, 2.5, 1.7, 2.5],
        },
      },
      {
        id: 'lines-hit',
        type: 'line',
        source: 'planetary-lines',
        paint: {
          'line-color': '#ffffff',
          'line-opacity': 0,
          'line-width': 15,
        },
      },
      {
        id: 'paran-points-hit',
        type: 'circle',
        source: 'paran-points',
        paint: {
          'circle-radius': 9,
          'circle-color': '#ffffff',
          'circle-opacity': 0,
        },
      },
      {
        id: 'journey-arcs-glow',
        type: 'line',
        source: 'journey-arcs',
        paint: {
          'line-color': theme === 'parchment' ? '#A6681B' : '#E8C170',
          'line-opacity': theme === 'parchment' ? 0.24 : 0.36,
          'line-width': 6.8,
          'line-blur': 3.2,
        },
      },
      {
        id: 'journey-arcs-lived',
        type: 'line',
        source: 'journey-arcs',
        filter: ['==', ['get', 'kind'], 'lived'],
        paint: {
          'line-color': theme === 'parchment' ? '#9C6216' : '#F1CE7E',
          'line-opacity': 0.96,
          'line-width': 2.3,
        },
      },
      {
        id: 'journey-arcs-visited',
        type: 'line',
        source: 'journey-arcs',
        filter: ['==', ['get', 'kind'], 'visited'],
        paint: {
          'line-color': theme === 'parchment' ? '#A6681B' : '#E8C170',
          'line-opacity': 0.92,
          'line-width': 2.15,
          'line-dasharray': [5.5, 2.8],
        },
      },
      {
        id: 'journey-arcs-dream',
        type: 'line',
        source: 'journey-arcs',
        filter: ['==', ['get', 'kind'], 'dream'],
        paint: {
          'line-color': theme === 'parchment' ? '#9E3E55' : '#E7B482',
          'line-opacity': 0.88,
          'line-width': 2.0,
          'line-dasharray': [2.6, 2.8],
        },
      },
      {
        id: 'compare-arc-glow',
        type: 'line',
        source: 'compare-arc',
        paint: {
          'line-color': p.compareArc,
          'line-opacity': 0.2,
          'line-width': 5,
          'line-blur': 2.5,
        },
      },
      {
        id: 'compare-arc-line',
        type: 'line',
        source: 'compare-arc',
        paint: {
          'line-color': p.compareArc,
          'line-opacity': p.compareArcOpacity,
          'line-width': 1.55,
          'line-dasharray': [4.5, 3.5],
        },
      },
      {
        id: 'markers-lifemap',
        type: 'circle',
        source: 'city-markers',
        filter: ['in', ['get', 'kind'], ['literal', ['lived', 'visited', 'dream']]],
        paint: {
          'circle-radius': 5.5,
          'circle-color': p.pinBg,
          'circle-stroke-color': [
            'match',
            ['get', 'kind'],
            'lived',
            '#E7C785',
            'visited',
            '#7FB2B8',
            '#C98A95',
          ],
          'circle-stroke-width': 1.6,
        },
      },
      {
        id: 'markers-top-ring',
        type: 'circle',
        source: 'city-markers',
        filter: ['==', ['get', 'kind'], 'top'],
        paint: {
          'circle-radius': 8.5,
          'circle-color': p.pinBg,
          'circle-stroke-color': p.pinStroke,
          'circle-stroke-width': 1.65,
        },
      },
      {
        id: 'markers-top-core',
        type: 'circle',
        source: 'city-markers',
        filter: ['==', ['get', 'kind'], 'top'],
        paint: {
          'circle-radius': 3,
          'circle-color': p.pinCore,
        },
      },
      {
        id: 'markers-birthplace-ring',
        type: 'circle',
        source: 'city-markers',
        filter: ['==', ['get', 'kind'], 'birthplace'],
        paint: {
          'circle-radius': 7,
          'circle-color': theme === 'parchment' ? 'rgba(143, 106, 46, 0.2)' : 'rgba(212, 174, 106, 0.24)',
          'circle-stroke-color': theme === 'parchment' ? '#7A541C' : '#F2EDE2',
          'circle-stroke-width': 1.6,
        },
      },
      {
        id: 'markers-compare-a',
        type: 'circle',
        source: 'city-markers',
        filter: ['==', ['get', 'kind'], 'compareA'],
        paint: {
          'circle-radius': 9,
          'circle-color': 'rgba(212, 174, 106, 0.28)',
          'circle-stroke-color': theme === 'parchment' ? '#9C6B14' : '#D4AE6A',
          'circle-stroke-width': 2,
        },
      },
      {
        id: 'markers-compare-b',
        type: 'circle',
        source: 'city-markers',
        filter: ['==', ['get', 'kind'], 'compareB'],
        paint: {
          'circle-radius': 9,
          'circle-color': 'rgba(127, 178, 184, 0.28)',
          'circle-stroke-color': theme === 'parchment' ? '#1F6E75' : '#7FB2B8',
          'circle-stroke-width': 2,
        },
      },
      {
        id: 'markers-selected-ring',
        type: 'circle',
        source: 'city-markers',
        filter: ['==', ['get', 'kind'], 'selected'],
        paint: {
          'circle-radius': 11.5,
          'circle-color': p.selectedFill,
          'circle-stroke-color': p.selectedStroke,
          'circle-stroke-width': 1.8,
        },
      },
      {
        id: 'markers-clicked-ring',
        type: 'circle',
        source: 'city-markers',
        filter: ['==', ['get', 'kind'], 'clicked'],
        paint: {
          'circle-radius': 8,
          'circle-color': theme === 'parchment' ? 'rgba(166, 58, 43, 0.2)' : 'rgba(231, 199, 133, 0.22)',
          'circle-stroke-color': theme === 'parchment' ? '#A63A2B' : '#E7C785',
          'circle-stroke-width': 1.6,
        },
      },
    ],
  };
}

/**
 * Deterministic PRNG for repeatable deep-space starfield & archival paper speckling.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawBackdropCanvas(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  theme: AtlasTheme,
  projection: AtlasProjection,
  mode: AtlasMode,
): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const globeCx = mode === 'arrival' && width >= 1024 ? width * 0.65 : width * 0.5;
  const globeCy = height * 0.5;

  if (theme === 'parchment') {
    const grad = ctx.createRadialGradient(
      globeCx,
      globeCy,
      Math.min(width, height) * 0.08,
      globeCx,
      globeCy,
      Math.max(width, height) * 0.78,
    );
    grad.addColorStop(0, '#F5EEE3');
    grad.addColorStop(0.65, '#ECE2D2');
    grad.addColorStop(1, '#DFD2BC');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle archival vellum grain dots
    const rng = mulberry32(202705);
    ctx.fillStyle = 'rgba(116, 94, 68, 0.045)';
    const grainCount = Math.min(480, Math.round((width * height) / 2800));
    for (let i = 0; i < grainCount; i++) {
      const gx = rng() * width;
      const gy = rng() * height;
      const gr = 0.5 + rng() * 0.9;
      ctx.fillRect(gx, gy, gr, gr);
    }

    // Engraved double-hairline frame ticks in corners
    const inset = 14;
    ctx.strokeStyle = 'rgba(130, 104, 72, 0.24)';
    ctx.lineWidth = 0.85;
    ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
    return;
  }

  // Nocturne: Deep Celestial Space + Faint Milky Way + Starfield
  const bg = ctx.createRadialGradient(
    globeCx,
    globeCy,
    Math.min(width, height) * 0.06,
    globeCx,
    globeCy,
    Math.max(width, height) * 0.85,
  );
  bg.addColorStop(0, '#091228');
  bg.addColorStop(0.42, '#050A18');
  bg.addColorStop(1, '#02040B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Faint diagonal Milky Way nebular ribbon
  ctx.save();
  ctx.translate(width * 0.52, height * 0.48);
  ctx.rotate(-0.46);
  const mw = ctx.createLinearGradient(0, -height * 0.32, 0, height * 0.32);
  mw.addColorStop(0, 'rgba(128, 160, 214, 0)');
  mw.addColorStop(0.32, 'rgba(132, 164, 218, 0.032)');
  mw.addColorStop(0.5, 'rgba(198, 184, 154, 0.048)');
  mw.addColorStop(0.68, 'rgba(120, 152, 206, 0.028)');
  mw.addColorStop(1, 'rgba(128, 160, 214, 0)');
  ctx.fillStyle = mw;
  ctx.fillRect(-width, -height * 0.34, width * 2, height * 0.68);
  ctx.restore();

  // Subtle celestial atmospheric aura behind the 3D globe
  if (projection === 'globe') {
    const rAura = Math.min(width, height) * 0.5;
    const aura = ctx.createRadialGradient(
      globeCx,
      globeCy,
      rAura * 0.5,
      globeCx,
      globeCy,
      rAura * 1.18,
    );
    aura.addColorStop(0, 'rgba(84, 134, 218, 0.20)');
    aura.addColorStop(0.52, 'rgba(212, 174, 106, 0.065)');
    aura.addColorStop(1, 'rgba(3, 6, 14, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, width, height);
  }

  // Deterministic multi-magnitude starfield (with warm gold, ice-blue, and ivory tints)
  const rng = mulberry32(19891213);
  const starColors = ['#F5EFE2', '#DAE6FA', '#F7E2B8', '#C8D8F2'];
  const starCount = Math.min(420, Math.max(180, Math.round((width * height) / 3600)));
  for (let i = 0; i < starCount; i++) {
    let sx = rng() * width;
    let sy = rng() * height;
    // Concentrate ~30% of fainter dust stars subtly along the Milky Way band
    if (i % 3 === 0) {
      const t = rng();
      const spread = (rng() - 0.5) * height * 0.34;
      sx = t * width;
      sy = height * (0.78 - t * 0.56) + spread;
    }
    const mag = rng();
    const radius = mag > 0.95 ? 1.55 : mag > 0.78 ? 1.05 : 0.65;
    const alpha = mag > 0.95 ? 0.78 : mag > 0.78 ? 0.46 : 0.24 + rng() * 0.16;
    ctx.beginPath();
    ctx.arc(sx, sy, radius, 0, Math.PI * 2);
    ctx.fillStyle = starColors[i % starColors.length];
    ctx.globalAlpha = alpha;
    ctx.fill();

    // Fine diffraction cross on the brightest ~14 navigation stars
    if (mag > 0.97) {
      ctx.strokeStyle = starColors[i % starColors.length];
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(sx - 4.5, sy);
      ctx.lineTo(sx + 4.5, sy);
      ctx.moveTo(sx, sy - 4.5);
      ctx.lineTo(sx, sy + 4.5);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

type BBox = [number, number, number, number];

function boxesOverlap(a: BBox, b: BBox): boolean {
  return !(a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]);
}

function canPlaceBox(placed: BBox[], box: BBox): boolean {
  for (let i = 0; i < placed.length; i++) {
    if (boxesOverlap(placed[i], box)) return false;
  }
  return true;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? rOuter : rInner;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawSunburst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  theme: AtlasTheme,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  const sunColor = theme === 'parchment' ? '#B37412' : '#F6D17B';
  const aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, 18);
  aura.addColorStop(0, theme === 'parchment' ? 'rgba(196, 134, 30, 0.36)' : 'rgba(246, 209, 123, 0.45)');
  aura.addColorStop(1, 'rgba(246, 209, 123, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, 18, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = sunColor;
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const len = i % 2 === 0 ? 11 : 8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 5.2, cy + Math.sin(a) * 5.2);
    ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fillStyle = theme === 'parchment' ? '#F8F0E3' : '#FFF4D2';
  ctx.fill();
  ctx.strokeStyle = sunColor;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.restore();
}

interface GlobeSilhouette {
  cx: number;
  cy: number;
  r: number;
}

interface OverlayRenderArgs {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  zoom: number;
  centerLon: number;
  centerLat: number;
  isGlobe: boolean;
  globeSilhouette: GlobeSilhouette | null;
  project: (
    lon: number,
    lat: number,
  ) => { x: number; y: number; visible: boolean; fade: number; dot: number };
  theme: AtlasTheme;
  mode: AtlasMode;
  lines: PlanetaryLine[];
  visiblePlanets: ReadonlySet<Planet>;
  visibleAngles: ReadonlySet<Angle>;
  activeLineId: string | null;
  topCities: { city: CityLocation; rank: number; score: number }[];
  selectedCity: CityLocation | null;
  birthplace: { name: string; country: string; lat: number; lon: number } | null;
  compareCityA?: CityLocation | null;
  compareCityB?: CityLocation | null;
  showCompare: boolean;
  lifeMapPins?: LifeMapPin[];
  clickedPin?: { lat: number; lon: number; label?: string } | null;
  solarTerminator?: SolarTerminatorResult | null;
  showTerminator: boolean;
  parans?: ParanCrossing[];
  showParans: boolean;
  rightInsetPx: number;
  reticleBloom: ReticleBloomState | null;
}

/**
 * Shared Zero-External-Dependency High-DPI Cartographic Typography & Ornament Renderer.
 * Drives BOTH the WebGL MapLibre overlay canvas AND the Canvas2D fallback cleanly!
 */
function renderCartographicOverlay({
  ctx,
  width,
  height,
  zoom,
  isGlobe,
  globeSilhouette,
  project,
  theme,
  mode,
  lines,
  visiblePlanets,
  visibleAngles,
  activeLineId,
  topCities,
  selectedCity,
  birthplace,
  compareCityA,
  compareCityB,
  showCompare,
  lifeMapPins,
  clickedPin,
  solarTerminator,
  showTerminator,
  parans,
  showParans,
  rightInsetPx,
  reticleBloom,
}: OverlayRenderArgs): void {
  ctx.clearRect(0, 0, width, height);

  const isParchment = theme === 'parchment';
  const placed: BBox[] = [];

  // Safe inner viewport bounds so NOTHING draws behind open right folio or collides with top/bottom HUD
  const safeRight = width - Math.max(18, rightInsetPx + 16);
  const leftMargin = mode === 'arrival' && width >= 1024 ? Math.round(width * 0.42) : 22;
  const rightMargin = width - Math.max(26, rightInsetPx + 22);
  const topMargin = mode === 'arrival' ? 74 : 90;
  const bottomMargin = Math.max(topMargin + 40, height - (mode === 'arrival' ? 68 : 142));

  // 0. Sculptural 3D Globe Limb Halo, Cast Shadow (Parchment) & Atmospheric Corona (Nocturne)
  if (isGlobe && globeSilhouette && globeSilhouette.r > 60 && globeSilhouette.r < Math.max(width, height) * 0.68) {
    const { cx, cy, r } = globeSilhouette;
    ctx.save();
    if (isParchment) {
      // Soft museum tabletop cast drop-shadow framing the archival vellum sphere
      const outerShadow = ctx.createRadialGradient(cx, cy, r - 1, cx, cy, r + 24);
      outerShadow.addColorStop(0, 'rgba(86, 65, 42, 0.24)');
      outerShadow.addColorStop(0.45, 'rgba(116, 90, 58, 0.09)');
      outerShadow.addColorStop(1, 'rgba(116, 90, 58, 0)');
      ctx.fillStyle = outerShadow;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 24, 0, Math.PI * 2);
      ctx.arc(cx, cy, r, 0, Math.PI * 2, true);
      ctx.fill('evenodd');

      // Subtle inner spherical shading so sunlit edge never dissolves into the parchment page
      const innerShade = ctx.createRadialGradient(cx - r * 0.18, cy - r * 0.16, r * 0.64, cx, cy, r);
      innerShade.addColorStop(0, 'rgba(112, 86, 54, 0)');
      innerShade.addColorStop(0.76, 'rgba(112, 86, 54, 0.04)');
      innerShade.addColorStop(1, 'rgba(92, 68, 40, 0.18)');
      ctx.fillStyle = innerShade;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // Engraved double sepia-brass astrolabe bezel ring
      ctx.beginPath();
      ctx.arc(cx, cy, r + 0.6, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(118, 88, 52, 0.64)';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, r + 6.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(143, 106, 46, 0.26)';
      ctx.lineWidth = 0.7;
      ctx.stroke();

      // Four fine cardinal registration ticks
      ctx.strokeStyle = 'rgba(130, 96, 48, 0.45)';
      ctx.lineWidth = 0.9;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (r + 3), cy + Math.sin(a) * (r + 3));
        ctx.lineTo(cx + Math.cos(a) * (r + 10), cy + Math.sin(a) * (r + 10));
        ctx.stroke();
      }
    } else {
      // Luminous sapphire-gold atmospheric limb corona for Nocturne 3D Earth
      const corona = ctx.createRadialGradient(cx, cy, r - 2, cx, cy, r + 28);
      corona.addColorStop(0, 'rgba(118, 174, 255, 0.34)');
      corona.addColorStop(0.28, 'rgba(78, 134, 224, 0.17)');
      corona.addColorStop(0.62, 'rgba(212, 174, 106, 0.07)');
      corona.addColorStop(1, 'rgba(3, 6, 14, 0)');
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 28, 0, Math.PI * 2);
      ctx.arc(cx, cy, Math.max(1, r - 2), 0, Math.PI * 2, true);
      ctx.fill('evenodd');

      ctx.beginPath();
      ctx.arc(cx, cy, r + 0.6, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(166, 206, 255, 0.36)';
      ctx.lineWidth = 1.05;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 1. Classical Italic Ocean & Continent Watermarks (strictly culled well inside globe limb)
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const insideGlobeDisk = (x: number, y: number, halfSpan: number): boolean => {
    if (!isGlobe || !globeSilhouette) return true;
    const dist = Math.hypot(x - globeSilhouette.cx, y - globeSilhouette.cy);
    return dist + halfSpan < globeSilhouette.r * 0.89;
  };

  const oceanFontSize = width < 520 ? 11 : zoom > 2.4 ? 14 : 12.5;
  ctx.font = `italic 400 ${oceanFontSize}px "EB Garamond", Georgia, serif`;
  ctx.fillStyle = isParchment ? 'rgba(104, 86, 64, 0.36)' : 'rgba(182, 204, 236, 0.26)';

  for (const ocean of worldLabels.oceans) {
    const pt = project(ocean.lon, ocean.lat);
    if (!pt.visible) continue;
    if (isGlobe && pt.dot < 0.38) continue;
    const spaced = ocean.name.split('').join(' ');
    const tw = ctx.measureText(spaced).width;
    if (pt.x - tw * 0.5 < 24 || pt.x + tw * 0.5 > safeRight - 10 || pt.y < 36 || pt.y > height - 36) {
      continue;
    }
    if (!insideGlobeDisk(pt.x, pt.y, tw * 0.45)) continue;
    const limbFade = isGlobe ? smoothstep(0.38, 0.6, pt.dot) : 1;
    ctx.globalAlpha = limbFade * (mode === 'arrival' ? 0.7 : 0.95);
    ctx.fillText(spaced, pt.x, pt.y);
  }

  if (zoom < 3.4) {
    const contFontSize = width < 520 ? 10.5 : 12;
    ctx.font = `500 ${contFontSize}px "EB Garamond", Georgia, serif`;
    ctx.fillStyle = isParchment ? 'rgba(88, 70, 50, 0.28)' : 'rgba(218, 196, 152, 0.22)';
    for (const cont of worldLabels.continents) {
      const pt = project(cont.lon, cont.lat);
      if (!pt.visible) continue;
      if (isGlobe && pt.dot < 0.4) continue;
      const spaced = cont.name.split('').join(' ');
      const tw = ctx.measureText(spaced).width;
      if (pt.x - tw * 0.5 < 24 || pt.x + tw * 0.5 > safeRight - 10 || pt.y < 36 || pt.y > height - 36) {
        continue;
      }
      if (!insideGlobeDisk(pt.x, pt.y, tw * 0.45)) continue;
      const limbFade = isGlobe ? smoothstep(0.4, 0.62, pt.dot) : 1;
      ctx.globalAlpha = limbFade * (mode === 'arrival' ? 0.65 : 0.92);
      ctx.fillText(spaced, pt.x, pt.y);
    }
  }
  ctx.restore();

  // 2. Subsolar Star Emblem
  if (showTerminator && solarTerminator) {
    const sunPt = project(solarTerminator.subsolarLon, solarTerminator.subsolarLat);
    if (sunPt.visible && sunPt.fade > 0.05 && sunPt.x < safeRight) {
      drawSunburst(ctx, sunPt.x, sunPt.y, theme, sunPt.fade);
    }
  }

  // 3. Paran Shimmering 4-Point Diamond Crossings
  if (showParans && parans && parans.length > 0) {
    const selectedLat = selectedCity?.lat ?? null;
    for (const paran of parans) {
      const pt = project(paran.lon, paran.lat);
      if (!pt.visible || pt.fade < 0.08) continue;
      if (pt.x < -12 || pt.x > safeRight || pt.y < -12 || pt.y > height + 12) continue;

      const isBandMatch = selectedLat !== null && Math.abs(paran.lat - selectedLat) <= 1.5;
      const starColor =
        paran.tone === 'harmonious'
          ? isParchment
            ? '#9C6B14'
            : '#F0CF85'
          : paran.tone === 'dynamic'
            ? isParchment
              ? '#9C3526'
              : '#DF8576'
            : isParchment
              ? '#1E4D7B'
              : '#8EC0E3';

      ctx.save();
      ctx.globalAlpha = pt.fade * (isBandMatch ? 1 : 0.76);
      if (isBandMatch) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 10, 0, Math.PI * 2);
        ctx.fillStyle = isParchment
          ? 'rgba(156, 107, 20, 0.18)'
          : 'rgba(240, 207, 133, 0.24)';
        ctx.fill();
      }
      drawFourPointStar(ctx, pt.x, pt.y, isBandMatch ? 6.5 : 4.6, isBandMatch ? 2.4 : 1.7);
      ctx.fillStyle = starColor;
      ctx.fill();
      ctx.strokeStyle = isParchment ? '#F7F1E7' : '#050914';
      ctx.lineWidth = 0.7;
      ctx.stroke();

      if (isBandMatch) {
        const tag = `${PLANET_GLYPHS[paran.planetA]}\uFE0E${paran.angleA}×${PLANET_GLYPHS[paran.planetB]}\uFE0E${paran.angleB}`;
        ctx.font = '500 10px "Azeret Mono", monospace';
        const tw = ctx.measureText(tag).width;
        const bx = pt.x + 9;
        const by = pt.y - 8;
        const box: BBox = [bx - 3, by - 2, bx + tw + 9, by + 16];
        if (bx + tw + 9 <= safeRight && canPlaceBox(placed, box)) {
          placed.push(box);
          drawRoundedRect(ctx, bx - 2, by, tw + 8, 15, 3);
          ctx.fillStyle = isParchment
            ? 'rgba(247, 241, 231, 0.92)'
            : 'rgba(7, 12, 24, 0.86)';
          ctx.fill();
          ctx.strokeStyle = starColor;
          ctx.lineWidth = 0.75;
          ctx.stroke();
          ctx.fillStyle = isParchment ? '#241D15' : '#F4EEE2';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(tag, bx + 2, by + 7.5);
        }
      }
      ctx.restore();
    }
  }

  // 4. Priority 1: Focal City Badges (Top 3, Selected, Compare A/B, Birthplace, Life Map, Clicked)
  const drawCityPill = (
    lon: number,
    lat: number,
    text: string,
    accent: string,
    emphasis: 'primary' | 'secondary' | 'subtle',
    rankBadge?: string,
  ) => {
    const pt = project(lon, lat);
    if (!pt.visible || pt.fade < 0.12) return;
    if (pt.x < 10 || pt.x > safeRight || pt.y < 14 || pt.y > height - 14) return;

    ctx.save();
    ctx.globalAlpha = pt.fade;

    if (rankBadge) {
      ctx.font = '600 9px "Azeret Mono", monospace';
      ctx.fillStyle = isParchment ? '#F7F1E7' : '#080D18';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(rankBadge, pt.x, pt.y + 0.5);
    }

    ctx.font =
      emphasis === 'primary'
        ? '600 11.5px "Hanken Grotesk", -apple-system, sans-serif'
        : '500 10.5px "Hanken Grotesk", -apple-system, sans-serif';
    const tw = ctx.measureText(text).width;
    const padX = emphasis === 'primary' ? 7 : 6;
    const h = emphasis === 'primary' ? 20 : 18;
    const w = tw + padX * 2;

    const candidates: [number, number][] = [
      [pt.x + 12, pt.y - h / 2],
      [pt.x - 12 - w, pt.y - h / 2],
      [pt.x - w / 2, pt.y - h - 11],
      [pt.x - w / 2, pt.y + 12],
    ];

    let chosen: [number, number] | null = null;
    for (const [cx, cy] of candidates) {
      if (cx < 8 || cx + w > safeRight || cy < 12 || cy + h > height - 12) continue;
      const box: BBox = [cx - 3, cy - 3, cx + w + 3, cy + h + 3];
      if (canPlaceBox(placed, box)) {
        placed.push(box);
        chosen = [cx, cy];
        break;
      }
    }

    if (chosen) {
      const [bx, by] = chosen;
      drawRoundedRect(ctx, bx, by, w, h, 3);
      ctx.fillStyle = isParchment
        ? 'rgba(248, 242, 233, 0.95)'
        : 'rgba(7, 12, 25, 0.90)';
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = emphasis === 'primary' ? 1.05 : 0.8;
      ctx.stroke();

      ctx.fillStyle = isParchment ? '#1E1812' : '#F3EDE0';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, bx + padX, by + h / 2 + 0.5);
    }
    ctx.restore();
  };

  if (mode === 'studio') {
    const compareIds = new Set<string>();
    if (showCompare) {
      if (compareCityA) {
        compareIds.add(compareCityA.id);
        drawCityPill(
          compareCityA.lon,
          compareCityA.lat,
          `A · ${compareCityA.name}`,
          isParchment ? '#9C6B14' : '#D4AE6A',
          'primary',
        );
      }
      if (compareCityB) {
        compareIds.add(compareCityB.id);
        drawCityPill(
          compareCityB.lon,
          compareCityB.lat,
          `B · ${compareCityB.name}`,
          isParchment ? '#1F6E75' : '#7FB2B8',
          'primary',
        );
      }
    }

    if (selectedCity && !compareIds.has(selectedCity.id)) {
      drawCityPill(
        selectedCity.lon,
        selectedCity.lat,
        selectedCity.name,
        isParchment ? '#A63A2B' : '#F2EDE2',
        'primary',
      );
    }

    for (const item of topCities) {
      if (compareIds.has(item.city.id)) continue;
      if (selectedCity && selectedCity.id === item.city.id) continue;
      drawCityPill(
        item.city.lon,
        item.city.lat,
        `#${item.rank} ${item.city.name}`,
        isParchment ? '#A63A2B' : '#CFA65B',
        'primary',
      );
    }

    if (clickedPin) {
      drawCityPill(
        clickedPin.lon,
        clickedPin.lat,
        clickedPin.label ?? formatCoordinate(clickedPin.lat, clickedPin.lon),
        isParchment ? '#A63A2B' : '#E7C785',
        'secondary',
      );
    }

    if (birthplace) {
      drawCityPill(
        birthplace.lon,
        birthplace.lat,
        `Origin · ${birthplace.name}`,
        isParchment ? '#7A541C' : 'rgba(242, 237, 226, 0.72)',
        'secondary',
      );
    }

    if (lifeMapPins) {
      for (const pin of lifeMapPins) {
        const pinAccent =
          pin.kind === 'lived'
            ? isParchment
              ? '#8E5B12'
              : '#E7C785'
            : pin.kind === 'visited'
              ? isParchment
                ? '#1F6E75'
                : '#7FB2B8'
              : isParchment
                ? '#9E3E55'
                : '#C98A95';
        drawCityPill(pin.lon, pin.lat, pin.name, pinAccent, 'subtle');
      }
    }
  }

  // 5. Priority 2: BREAKTHROUGH — INLINE ROTATED PLANETARY LINE LABELS ALONG EVERY VISIBLE CURVE
  const visibleLines = lines.filter(
    (l) => visiblePlanets.has(l.planet) && visibleAngles.has(l.angle),
  );
  const orderedLines = activeLineId
    ? [...visibleLines].sort((a, b) => (a.id === activeLineId ? -1 : b.id === activeLineId ? 1 : 0))
    : visibleLines;

  const maxLabelsPerLine = mode === 'arrival' ? 1 : zoom >= 1.6 ? 2 : 1;

  for (const line of orderedLines) {
    const isFocused = activeLineId === line.id;
    const isDimmed = Boolean(activeLineId && !isFocused);
    const color = getThemePlanetColor(line.planet, theme);
    const labelText = `${PLANET_GLYPHS[line.planet]}\uFE0E ${line.planet} · ${line.angle}`;

    ctx.font = isFocused
      ? '600 11px "Hanken Grotesk", -apple-system, sans-serif'
      : '500 10.5px "Hanken Grotesk", -apple-system, sans-serif';
    const tw = ctx.measureText(labelText).width;
    const pillW = tw + 13;
    const pillH = 19;

    let placedForLine = 0;
    const lineLabelAnchors: [number, number][] = [];

    for (const seg of line.segments) {
      if (placedForLine >= maxLabelsPerLine || seg.length < 3) continue;

      const pts: { x: number; y: number; fade: number }[] = [];
      for (let i = 0; i < seg.length; i++) {
        const pt = project(seg[i][0], seg[i][1]);
        if (pt.visible && pt.fade > 0.24) {
          pts.push({ x: pt.x, y: pt.y, fade: pt.fade });
        }
      }
      if (pts.length < 3) continue;

      const inBoundsIdx: number[] = [];
      for (let i = 1; i < pts.length - 1; i++) {
        const p = pts[i];
        if (
          p.x >= leftMargin + pillW * 0.5 &&
          p.x <= rightMargin - pillW * 0.5 &&
          p.y >= topMargin + pillH * 0.5 &&
          p.y <= bottomMargin - pillH * 0.5
        ) {
          inBoundsIdx.push(i);
        }
      }
      if (inBoundsIdx.length === 0) continue;

      const fractions =
        maxLabelsPerLine === 2
          ? [0.32, 0.68, 0.5, 0.2, 0.8]
          : [0.46, 0.28, 0.68, 0.18, 0.82];

      for (const frac of fractions) {
        if (placedForLine >= maxLabelsPerLine) break;
        const idx = inBoundsIdx[Math.min(inBoundsIdx.length - 1, Math.floor(frac * inBoundsIdx.length))];
        const p = pts[idx];

        // Keep multiple labels on the same line well separated (>= 175px)
        let tooCloseSameLine = false;
        for (const [ax, ay] of lineLabelAnchors) {
          if (Math.hypot(p.x - ax, p.y - ay) < 175) {
            tooCloseSameLine = true;
            break;
          }
        }
        if (tooCloseSameLine) continue;

        let prevIdx = Math.max(0, idx - 1);
        while (prevIdx > 0 && Math.hypot(p.x - pts[prevIdx].x, p.y - pts[prevIdx].y) < 14) {
          prevIdx--;
        }
        let nextIdx = Math.min(pts.length - 1, idx + 1);
        while (
          nextIdx < pts.length - 1 &&
          Math.hypot(pts[nextIdx].x - p.x, pts[nextIdx].y - p.y) < 14
        ) {
          nextIdx++;
        }

        const dx = pts[nextIdx].x - pts[prevIdx].x;
        const dy = pts[nextIdx].y - pts[prevIdx].y;
        const span = Math.hypot(dx, dy);
        if (span < 6 || span > 420) continue;

        let angle = Math.atan2(dy, dx);
        if (angle > Math.PI / 2) angle -= Math.PI;
        if (angle < -Math.PI / 2) angle += Math.PI;

        const cosA = Math.abs(Math.cos(angle));
        const sinA = Math.abs(Math.sin(angle));
        const halfW = (pillW * cosA + pillH * sinA) * 0.5 + 4;
        const halfH = (pillW * sinA + pillH * cosA) * 0.5 + 4;
        const box: BBox = [p.x - halfW, p.y - halfH, p.x + halfW, p.y + halfH];

        // Strict right-folio & HUD clipping guard
        if (box[0] < leftMargin || box[2] > rightMargin || box[1] < topMargin || box[3] > bottomMargin) {
          continue;
        }
        if (!canPlaceBox(placed, box)) continue;
        placed.push(box);
        lineLabelAnchors.push([p.x, p.y]);
        placedForLine++;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(angle);
        ctx.globalAlpha = p.fade * (isDimmed ? 0.16 : isFocused ? 1 : mode === 'arrival' ? 0.82 : 0.96);

        drawRoundedRect(ctx, -pillW / 2, -pillH / 2, pillW, pillH, 9.5);
        ctx.fillStyle = isParchment
          ? isFocused
            ? 'rgba(250, 245, 236, 0.97)'
            : 'rgba(247, 240, 230, 0.91)'
          : isFocused
            ? 'rgba(7, 13, 28, 0.96)'
            : 'rgba(6, 11, 24, 0.84)';
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = isFocused ? 1.25 : 0.85;
        ctx.stroke();

        ctx.fillStyle = isParchment ? color : isFocused ? '#FFF8E8' : color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelText, 0, 0.5);
        ctx.restore();
      }
    }
  }

  // 6. Priority 3: Zoom-Adaptive World Cities (`worldLabels.json`)
  const maxRank =
    mode === 'arrival' ? 1 : zoom >= 3.1 ? 3 : zoom >= 1.75 ? 2 : 1;

  ctx.save();
  for (const city of worldLabels.cities) {
    if (city.rank > maxRank) continue;
    const pt = project(city.lon, city.lat);
    if (!pt.visible || pt.fade < 0.24) continue;
    if (pt.x < 16 || pt.x > safeRight - 10 || pt.y < 18 || pt.y > height - 18) continue;

    let nearFocal = false;
    if (selectedCity && Math.abs(selectedCity.lat - city.lat) < 0.6 && Math.abs(selectedCity.lon - city.lon) < 0.6) {
      nearFocal = true;
    }
    if (!nearFocal) {
      for (const tc of topCities) {
        if (Math.abs(tc.city.lat - city.lat) < 0.6 && Math.abs(tc.city.lon - city.lon) < 0.6) {
          nearFocal = true;
          break;
        }
      }
    }
    if (nearFocal) continue;

    const fontSize = city.rank === 1 ? 10.5 : 9.8;
    ctx.font = `${city.rank === 1 ? 500 : 400} ${fontSize}px "Hanken Grotesk", -apple-system, sans-serif`;
    const tw = ctx.measureText(city.name).width;
    const bx = pt.x + 6;
    const by = pt.y - 7;
    if (bx + tw + 4 > safeRight) continue;
    const box: BBox = [pt.x - 4, by - 2, bx + tw + 5, by + 15];
    if (!canPlaceBox(placed, box)) continue;
    placed.push(box);

    ctx.globalAlpha = pt.fade * (mode === 'arrival' ? 0.55 : city.rank === 1 ? 0.82 : 0.68);
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, city.rank === 1 ? 2.0 : 1.5, 0, Math.PI * 2);
    ctx.fillStyle = isParchment ? '#6E5A44' : '#CFA65B';
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = isParchment ? 'rgba(247, 241, 231, 0.88)' : 'rgba(7, 12, 24, 0.84)';
    ctx.strokeText(city.name, bx, pt.y + 0.5);
    ctx.fillStyle = isParchment ? '#362B20' : '#DCE4F0';
    ctx.fillText(city.name, bx, pt.y + 0.5);
  }
  ctx.restore();

  // 7. Expanding Brass Reticle Bloom on Globe Spin Landing
  if (reticleBloom) {
    const elapsed = performance.now() - reticleBloom.startTime;
    const t = elapsed / reticleBloom.durationMs;
    if (t >= 0 && t <= 1) {
      const pt = project(reticleBloom.lon, reticleBloom.lat);
      if (pt.visible) {
        const ease = 1 - Math.pow(1 - t, 3);
        const alpha = (1 - t) * 0.92;
        const r1 = 10 + ease * 46;
        const r2 = 6 + ease * 26;
        const brassColor = isParchment ? '#A63A2B' : '#E7C785';

        ctx.save();
        ctx.strokeStyle = brassColor;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r1, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = alpha * 0.65;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Fine astrolabe crosshairs
        const ch = 16 + ease * 14;
        ctx.globalAlpha = alpha * 0.8;
        ctx.beginPath();
        ctx.moveTo(pt.x - ch, pt.y);
        ctx.lineTo(pt.x - 6, pt.y);
        ctx.moveTo(pt.x + 6, pt.y);
        ctx.lineTo(pt.x + ch, pt.y);
        ctx.moveTo(pt.x, pt.y - ch);
        ctx.lineTo(pt.x, pt.y - 6);
        ctx.moveTo(pt.x, pt.y + 6);
        ctx.lineTo(pt.x, pt.y + ch);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Silence unused param notice if needed
  void isGlobe;
}

function pointToSegmentDistPx(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * High-Craft Canvas2D Orthographic-Sphere (3D Globe) & Engraved 2D Atlas Fallback
 * used gracefully whenever WebGL is unavailable.
 */
function FallbackMap2D({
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
  activeLineId,
  onHover,
  onInspectLine,
  onSelectCity,
  onGlobeClick,
  focusCommand,
  onCursorMove,
  zoomActionRef,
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
  clickedPin,
  showNightLights,
  rightInsetPx,
  spinNonce,
  spinTarget,
}: {
  lines: PlanetaryLine[];
  partnerLines?: PlanetaryLine[] | null;
  groupLines?: { id: string; label?: string; color?: string; lines: PlanetaryLine[] }[];
  sensitivity?: TimeSensitivityResult | null;
  showSensitivityBands: boolean;
  visiblePlanets: ReadonlySet<Planet>;
  visibleAngles: ReadonlySet<Angle>;
  topCities: { city: CityLocation; rank: number; score: number }[];
  birthplace: { name: string; country: string; lat: number; lon: number } | null;
  selectedCity: CityLocation | null;
  compareCityA?: CityLocation | null;
  compareCityB?: CityLocation | null;
  showCompare: boolean;
  activeLineId: string | null;
  onHover: (info: HoverInfo | null) => void;
  onInspectLine: (lineId: string | null) => void;
  onSelectCity: (cityId: string) => void;
  onGlobeClick?: (coords: { lat: number; lon: number }) => void;
  focusCommand?: MapFocusCommand | null;
  onCursorMove?: (coords: { lat: number; lon: number } | null) => void;
  zoomActionRef: React.MutableRefObject<{
    zoomIn: () => void;
    zoomOut: () => void;
    reset: () => void;
    centerOn: (lat: number, lon: number, zoom?: number) => void;
  } | null>;
  theme: AtlasTheme;
  projection: AtlasProjection;
  mode: AtlasMode;
  solarTerminator?: SolarTerminatorResult | null;
  showTerminator: boolean;
  parans?: ParanCrossing[];
  showParans: boolean;
  localSpaceRays?: LocalSpaceRay[];
  showLocalSpace: boolean;
  transitLines?: PlanetaryLine[];
  showTransits: boolean;
  journeyArcs?: JourneyArc[];
  lifeMapPins?: LifeMapPin[];
  clickedPin?: { lat: number; lon: number; label?: string } | null;
  showNightLights: boolean;
  rightInsetPx: number;
  spinNonce?: number;
  spinTarget?: { lat: number; lon: number; label?: string } | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState({ centerLon: -18, centerLat: 22, zoom: 1.08 });
  const [reticleBloom, setReticleBloom] = useState<ReticleBloomState | null>(null);
  const dragRef = useRef({
    dragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    startLon: -18,
    startLat: 22,
  });
  const [size, setSize] = useState({ width: 1200, height: 760 });
  const prevSpinRef = useRef(spinNonce ?? 0);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Gentle arrival idle rotation in Canvas2D fallback
  useEffect(() => {
    if (mode !== 'arrival' || prefersReducedMotion()) return;
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (ts: number) => {
      const dt = Math.min(50, ts - lastTs);
      lastTs = ts;
      if (!dragRef.current.dragging) {
        setView((v) => ({
          ...v,
          centerLon: ((((v.centerLon + dt * 0.008) + 180) % 360) + 360) % 360 - 180,
        }));
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode]);

  // Spin ritual in Canvas2D fallback
  useEffect(() => {
    const nonce = spinNonce ?? 0;
    if (nonce <= prevSpinRef.current || nonce === 0) return;
    prevSpinRef.current = nonce;
    const target = spinTarget ?? selectedCity ?? topCities[0]?.city ?? { lat: 38.72, lon: -9.14 };
    setView({ centerLon: target.lon, centerLat: target.lat, zoom: 1.4 });
    setReticleBloom({
      lat: target.lat,
      lon: target.lon,
      startTime: performance.now(),
      durationMs: 900,
    });
  }, [spinNonce, spinTarget, selectedCity, topCities]);

  useEffect(() => {
    zoomActionRef.current = {
      zoomIn: () => setView((v) => ({ ...v, zoom: Math.min(6, v.zoom * 1.32) })),
      zoomOut: () => setView((v) => ({ ...v, zoom: Math.max(0.75, v.zoom / 1.32) })),
      reset: () => setView({ centerLon: -12, centerLat: 20, zoom: 1.08 }),
      centerOn: (lat, lon, zoom = 2.0) =>
        setView({ centerLon: lon, centerLat: lat, zoom: Math.max(0.9, Math.min(5, zoom)) }),
    };
  }, [zoomActionRef]);

  useEffect(() => {
    if (!focusCommand) return;
    if (focusCommand.kind === 'reset') {
      setView({ centerLon: -12, centerLat: 20, zoom: 1.08 });
    } else if (
      focusCommand.kind === 'point' &&
      focusCommand.lat !== undefined &&
      focusCommand.lon !== undefined
    ) {
      setView({
        centerLon: focusCommand.lon,
        centerLat: focusCommand.lat,
        zoom: Math.max(1.25, Math.min(4.5, (focusCommand.zoom ?? 3.4) * 0.58)),
      });
    } else if (focusCommand.kind === 'bounds' && focusCommand.bounds) {
      const [[minLon, minLat], [maxLon, maxLat]] = focusCommand.bounds;
      const spanLon = Math.max(20, Math.abs(maxLon - minLon));
      const spanLat = Math.max(15, Math.abs(maxLat - minLat));
      setView({
        centerLon: (minLon + maxLon) / 2,
        centerLat: (minLat + maxLat) / 2,
        zoom: Math.max(0.95, Math.min(3.5, Math.min(200 / spanLon, 110 / spanLat))),
      });
    }
  }, [focusCommand]);

  const isGlobe = projection === 'globe';
  const globeCx =
    mode === 'arrival' && size.width >= 1024
      ? size.width * 0.65
      : (size.width - rightInsetPx) * 0.5;
  const globeCy = size.height * 0.5;
  const globeRadius = Math.min(size.width - rightInsetPx, size.height) * 0.39 * view.zoom;

  const project = useCallback(
    (lon: number, lat: number): { x: number; y: number; visible: boolean; fade: number; dot: number } => {
      if (isGlobe) {
        const res = projectOrthographic(
          lon,
          lat,
          view.centerLon,
          view.centerLat,
          globeCx,
          globeCy,
          globeRadius,
        );
        return {
          x: res.x,
          y: res.y,
          visible: res.visible,
          fade: smoothstep(0.06, 0.34, res.dot),
          dot: res.dot,
        };
      }
      const scale = Math.max(size.width / 360, size.height / 180) * view.zoom;
      const x = (size.width - rightInsetPx) / 2 + (lon - view.centerLon) * scale;
      const y = size.height / 2 - (lat - view.centerLat) * scale;
      return { x, y, visible: true, fade: 1, dot: 1 };
    },
    [
      isGlobe,
      view.centerLon,
      view.centerLat,
      view.zoom,
      globeCx,
      globeCy,
      globeRadius,
      size.width,
      size.height,
      rightInsetPx,
    ],
  );

  const unproject = useCallback(
    (x: number, y: number): { lat: number; lon: number } | null => {
      if (isGlobe) {
        return unprojectOrthographic(
          x,
          y,
          view.centerLon,
          view.centerLat,
          globeCx,
          globeCy,
          globeRadius,
        );
      }
      const scale = Math.max(size.width / 360, size.height / 180) * view.zoom;
      const lon = view.centerLon + (x - (size.width - rightInsetPx) / 2) / scale;
      const lat = view.centerLat - (y - size.height / 2) / scale;
      return {
        lat: Math.max(-85, Math.min(85, lat)),
        lon: ((((lon + 180) % 360) + 360) % 360) - 180,
      };
    },
    [
      isGlobe,
      view.centerLon,
      view.centerLat,
      view.zoom,
      globeCx,
      globeCy,
      globeRadius,
      size.width,
      size.height,
      rightInsetPx,
    ],
  );

  const compareArc = useMemo(
    () => (showCompare ? buildCompareArcGeoJSON(compareCityA, compareCityB) : null),
    [showCompare, compareCityA, compareCityB],
  );

  const journeyGeo = useMemo(() => buildJourneyArcsGeoJSON(journeyArcs), [journeyArcs]);

  const sensitivityGeo = useMemo(
    () =>
      showSensitivityBands
        ? buildSensitivityGeoJSON(sensitivity, visiblePlanets, visibleAngles, theme)
        : null,
    [showSensitivityBands, sensitivity, visiblePlanets, visibleAngles, theme],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(size.width * dpr));
    canvas.height = Math.max(1, Math.round(size.height * dpr));

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);

    const p = THEME_PAINTS[theme];
    const isParchment = theme === 'parchment';

    ctx.save();
    if (isGlobe) {
      // Sphere clip & spherical ocean shading
      ctx.beginPath();
      ctx.arc(globeCx, globeCy, globeRadius, 0, Math.PI * 2);
      const oceanGrad = ctx.createRadialGradient(
        globeCx - globeRadius * 0.28,
        globeCy - globeRadius * 0.25,
        globeRadius * 0.1,
        globeCx,
        globeCy,
        globeRadius,
      );
      if (isParchment) {
        oceanGrad.addColorStop(0, '#F3EADB');
        oceanGrad.addColorStop(0.75, '#EAE0CF');
        oceanGrad.addColorStop(1, '#D8C9B2');
      } else {
        oceanGrad.addColorStop(0, '#0C1732');
        oceanGrad.addColorStop(0.7, '#060C1C');
        oceanGrad.addColorStop(1, '#02050E');
      }
      ctx.fillStyle = oceanGrad;
      ctx.fill();
      ctx.clip();
    } else {
      ctx.fillStyle = p.ocean;
      ctx.fillRect(0, 0, size.width, size.height);
    }

    const tracePolyline = (coords: [number, number][]) => {
      ctx.beginPath();
      let penDown = false;
      let prevX = 0;
      let prevY = 0;
      for (let i = 0; i < coords.length; i++) {
        const pt = project(coords[i][0], coords[i][1]);
        if (!pt.visible) {
          penDown = false;
          continue;
        }
        if (!penDown || Math.hypot(pt.x - prevX, pt.y - prevY) > size.width * 0.35) {
          ctx.moveTo(pt.x, pt.y);
          penDown = true;
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
        prevX = pt.x;
        prevY = pt.y;
      }
    };

    // Graticule
    for (let lon = -180; lon <= 180; lon += 15) {
      const seg: [number, number][] = [];
      for (let lat = -84; lat <= 84; lat += 6) seg.push([lon, lat]);
      tracePolyline(seg);
      ctx.strokeStyle = lon === 0 ? p.graticuleMajor : p.graticuleMinor;
      ctx.globalAlpha = lon === 0 ? p.graticuleMajorOpacity : p.graticuleMinorOpacity;
      ctx.lineWidth = lon === 0 ? 0.95 : 0.65;
      ctx.stroke();
    }
    for (let lat = -75; lat <= 75; lat += 15) {
      const seg: [number, number][] = [];
      for (let lon = -180; lon <= 180; lon += 6) seg.push([lon, lat]);
      tracePolyline(seg);
      ctx.strokeStyle = lat === 0 ? p.graticuleMajor : p.graticuleMinor;
      ctx.globalAlpha = lat === 0 ? p.graticuleMajorOpacity : p.graticuleMinorOpacity;
      ctx.lineWidth = lat === 0 ? 0.95 : 0.65;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Landmasses
    const drawRing = (ring: number[][]) => {
      let started = false;
      for (let i = 0; i < ring.length; i++) {
        const pt = project(ring[i][0], ring[i][1]);
        if (isGlobe && !pt.visible) {
          started = false;
          continue;
        }
        if (!started) {
          ctx.moveTo(pt.x, pt.y);
          started = true;
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
      }
      if (started && !isGlobe) ctx.closePath();
    };
    ctx.beginPath();
    for (const f of worldLand.features) {
      if (f.geometry.type === 'Polygon') {
        for (const ring of f.geometry.coordinates) drawRing(ring);
      } else if (f.geometry.type === 'MultiPolygon') {
        for (const poly of f.geometry.coordinates) {
          for (const ring of poly) drawRing(ring);
        }
      }
    }
    ctx.fillStyle = p.land;
    ctx.fill();
    ctx.strokeStyle = p.coast;
    ctx.globalAlpha = p.coastOpacity;
    ctx.lineWidth = 0.85;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Night-city constellations in Nocturne
    if (!isParchment && showNightLights) {
      for (let i = 0; i < nightLights.length; i++) {
        const [lon, lat, intensity] = nightLights[i];
        const pt = project(lon, lat);
        if (!pt.visible || pt.fade < 0.1) continue;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 0.7 + intensity * 1.1, 0, Math.PI * 2);
        ctx.fillStyle = '#FFE8B0';
        ctx.globalAlpha = pt.fade * (0.16 + intensity * 0.52);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Solar Terminator Shadow & Line
    if (showTerminator && solarTerminator) {
      if (!isGlobe) {
        for (const ring of solarTerminator.nightPolygon) {
          ctx.save();
          ctx.beginPath();
          ring.forEach(([lon, lat], i) => {
            const pt = project(lon, Math.max(-85, Math.min(85, lat)));
            if (i === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.closePath();
          ctx.fillStyle = p.nightShadow;
          ctx.globalAlpha = p.nightShadowOpacity;
          ctx.fill();
          ctx.restore();
        }
      }
      for (const seg of solarTerminator.terminatorLine) {
        tracePolyline(seg);
        ctx.strokeStyle = p.terminatorLine;
        ctx.globalAlpha = 0.62;
        ctx.lineWidth = 1.1;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.globalAlpha = 1;
    }

    // Sensitivity Bands
    if (sensitivityGeo) {
      for (const feat of sensitivityGeo.lines.features) {
        tracePolyline(feat.geometry.coordinates as [number, number][]);
        ctx.strokeStyle = feat.properties.color;
        ctx.globalAlpha = 0.3;
        ctx.lineWidth = 1.05;
        ctx.setLineDash([2.5, 3.5]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.globalAlpha = 1;
    }

    // Local Space Rays
    if (showLocalSpace && localSpaceRays) {
      for (const ray of localSpaceRays) {
        if (!visiblePlanets.has(ray.planet)) continue;
        const color = getThemePlanetColor(ray.planet, theme);
        for (const seg of ray.segments) {
          tracePolyline(seg);
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = 1.15;
          ctx.setLineDash([3.5, 2.5]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      ctx.globalAlpha = 1;
    }

    // 2027 Live Sky Transits
    if (showTransits && transitLines) {
      const tColor = isParchment ? '#7B5A28' : '#E6D8B4';
      for (const line of transitLines) {
        if (!visibleAngles.has(line.angle)) continue;
        for (const seg of line.segments) {
          tracePolyline(seg);
          ctx.strokeStyle = tColor;
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = 1.25;
          ctx.setLineDash([2.2, 3.6]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      ctx.globalAlpha = 1;
    }

    // Partner & Group Lines
    if (partnerLines) {
      for (const line of partnerLines) {
        if (!visiblePlanets.has(line.planet) || !visibleAngles.has(line.angle)) continue;
        for (const seg of line.segments) {
          tracePolyline(seg);
          ctx.strokeStyle = p.partnerColor;
          ctx.globalAlpha = 0.42;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([3, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }
    if (groupLines) {
      for (const grp of groupLines) {
        for (const line of grp.lines) {
          if (!visiblePlanets.has(line.planet) || !visibleAngles.has(line.angle)) continue;
          for (const seg of line.segments) {
            tracePolyline(seg);
            ctx.strokeStyle = grp.color || p.partnerColor;
            ctx.globalAlpha = 0.4;
            ctx.lineWidth = 1.15;
            ctx.setLineDash([3, 3.5]);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
      }
    }
    ctx.globalAlpha = 1;

    // Primary Planetary Lines (with Focus Spotlight)
    for (const line of lines) {
      if (!visiblePlanets.has(line.planet) || !visibleAngles.has(line.angle)) continue;
      const color = getThemePlanetColor(line.planet, theme);
      const style = ANGLE_STYLES[line.angle];
      const isFocused = activeLineId === line.id;
      const isDimmed = Boolean(activeLineId && !isFocused);
      const dash = style.dashArray ? style.dashArray.map((n) => n * 2.1) : [];

      for (const seg of line.segments) {
        if (seg.length < 2) continue;
        tracePolyline(seg);
        ctx.strokeStyle = color;
        ctx.globalAlpha = isFocused ? 0.34 : isDimmed ? 0.03 : p.glowOpacity;
        ctx.lineWidth = isFocused ? 9.5 : 5.5;
        ctx.setLineDash([]);
        ctx.stroke();

        tracePolyline(seg);
        ctx.strokeStyle = color;
        ctx.globalAlpha = isFocused ? 1 : isDimmed ? 0.12 : 0.92;
        ctx.lineWidth = (isFocused ? 3.0 : 1.85) * style.widthScale;
        ctx.setLineDash(dash);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.globalAlpha = 1;

    // Journey Arcs & Compare Arc
    for (const f of journeyGeo.features) {
      tracePolyline(f.geometry.coordinates as [number, number][]);
      ctx.strokeStyle =
        f.properties.kind === 'lived'
          ? isParchment
            ? '#8E5B12'
            : '#E7C785'
          : f.properties.kind === 'visited'
            ? isParchment
              ? '#1F6E75'
              : '#85BCC2'
            : isParchment
              ? '#9E3E55'
              : '#D9A4AE';
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 1.65;
      ctx.setLineDash(f.properties.kind === 'lived' ? [] : [4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (compareArc) {
      for (const f of compareArc.features) {
        tracePolyline(f.geometry.coordinates as [number, number][]);
        ctx.strokeStyle = p.compareArc;
        ctx.globalAlpha = p.compareArcOpacity;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4.5, 3.5]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.globalAlpha = 1;

    // City Pins on Sphere
    const drawPin = (lon: number, lat: number, radius: number, fill: string, stroke: string) => {
      const pt = project(lon, lat);
      if (!pt.visible) return;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    };
    if (birthplace) drawPin(birthplace.lon, birthplace.lat, 6.5, 'rgba(212, 174, 106, 0.25)', p.pinCore);
    for (const item of topCities) {
      drawPin(item.city.lon, item.city.lat, 8, p.pinBg, p.pinStroke);
    }
    if (selectedCity) {
      drawPin(selectedCity.lon, selectedCity.lat, 11, p.selectedFill, p.selectedStroke);
    }

    ctx.restore();

    // Atmospheric Limb Rim on 3D Fallback Sphere
    if (isGlobe) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(globeCx, globeCy, globeRadius, 0, Math.PI * 2);
      ctx.strokeStyle = isParchment
        ? 'rgba(130, 104, 72, 0.5)'
        : 'rgba(134, 178, 240, 0.45)';
      ctx.lineWidth = isParchment ? 1.4 : 2.0;
      ctx.stroke();
      ctx.restore();
    }

    // Render identical High-DPI Cartographic Overlay (Inline Curve Labels, Parans, World Labels!)
    renderCartographicOverlay({
      ctx,
      width: size.width,
      height: size.height,
      zoom: view.zoom * 1.4,
      centerLon: view.centerLon,
      centerLat: view.centerLat,
      isGlobe,
      globeSilhouette: isGlobe ? { cx: globeCx, cy: globeCy, r: globeRadius } : null,
      project,
      theme,
      mode,
      lines,
      visiblePlanets,
      visibleAngles,
      activeLineId,
      topCities,
      selectedCity,
      birthplace,
      compareCityA,
      compareCityB,
      showCompare,
      lifeMapPins,
      clickedPin,
      solarTerminator,
      showTerminator,
      parans,
      showParans,
      rightInsetPx,
      reticleBloom,
    });
  }, [
    size,
    isGlobe,
    globeCx,
    globeCy,
    globeRadius,
    view,
    project,
    theme,
    mode,
    lines,
    partnerLines,
    groupLines,
    sensitivityGeo,
    visiblePlanets,
    visibleAngles,
    topCities,
    birthplace,
    selectedCity,
    compareCityA,
    compareCityB,
    showCompare,
    compareArc,
    journeyGeo,
    lifeMapPins,
    clickedPin,
    solarTerminator,
    showTerminator,
    parans,
    showParans,
    localSpaceRays,
    showLocalSpace,
    transitLines,
    showTransits,
    showNightLights,
    activeLineId,
    rightInsetPx,
    reticleBloom,
  ]);

  const hitTest = useCallback(
    (mx: number, my: number): HoverInfo | null => {
      for (const item of topCities) {
        const pt = project(item.city.lon, item.city.lat);
        if (pt.visible && Math.hypot(mx - pt.x, my - pt.y) <= 13) {
          return {
            x: mx,
            y: my,
            kind: 'city',
            cityLabel: `#${item.rank} ${item.city.name}`,
            citySub: `${item.city.country} — Index ${item.score}`,
          };
        }
      }
      let bestLine: PlanetaryLine | null = null;
      let bestDist = 10;
      for (const line of lines) {
        if (!visiblePlanets.has(line.planet) || !visibleAngles.has(line.angle)) continue;
        for (const seg of line.segments) {
          for (let i = 1; i < seg.length; i++) {
            const a = project(seg[i - 1][0], seg[i - 1][1]);
            const b = project(seg[i][0], seg[i][1]);
            if (!a.visible || !b.visible) continue;
            const d = pointToSegmentDistPx(mx, my, a.x, a.y, b.x, b.y);
            if (d < bestDist) {
              bestDist = d;
              bestLine = line;
            }
          }
        }
      }
      if (bestLine) {
        return {
          x: mx,
          y: my,
          kind: 'line',
          lineId: bestLine.id,
          planet: bestLine.planet,
          angle: bestLine.angle,
        };
      }
      return null;
    },
    [topCities, lines, visiblePlanets, visibleAngles, project],
  );

  return (
    <canvas
      ref={canvasRef}
      className="atlas-canvas-2d"
      style={{ position: 'relative', zIndex: 1, background: 'transparent' }}
      aria-label="Interactive astrocartography celestial globe"
      onMouseDown={(e) => {
        dragRef.current = {
          dragging: true,
          moved: false,
          startX: e.clientX,
          startY: e.clientY,
          startLon: view.centerLon,
          startLat: view.centerLat,
        };
      }}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        onCursorMove?.(unproject(mx, my));

        if (dragRef.current.dragging) {
          const dx = e.clientX - dragRef.current.startX;
          const dy = e.clientY - dragRef.current.startY;
          if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragRef.current.moved = true;
          const degPerPx = isGlobe ? 90 / Math.max(120, globeRadius) : 360 / (size.width * view.zoom);
          setView((v) => ({
            ...v,
            centerLon: ((((dragRef.current.startLon - dx * degPerPx) + 180) % 360) + 360) % 360 - 180,
            centerLat: Math.max(-72, Math.min(72, dragRef.current.startLat + dy * degPerPx)),
          }));
          onHover(null);
          return;
        }
        onHover(hitTest(mx, my));
      }}
      onMouseUp={(e) => {
        const wasMoved = dragRef.current.moved;
        dragRef.current.dragging = false;
        if (!wasMoved) {
          const rect = e.currentTarget.getBoundingClientRect();
          const mx = e.clientX - rect.left;
          const my = e.clientY - rect.top;
          const hit = hitTest(mx, my);
          if (hit?.kind === 'line' && hit.lineId) {
            onInspectLine(hit.lineId);
          } else if (hit?.kind === 'city') {
            const match = topCities.find((c) => `#${c.rank} ${c.city.name}` === hit.cityLabel);
            if (match) onSelectCity(match.city.id);
          } else {
            onInspectLine(null);
            const coords = unproject(mx, my);
            if (coords) onGlobeClick?.(coords);
          }
        }
      }}
      onMouseLeave={() => {
        dragRef.current.dragging = false;
        onHover(null);
        onCursorMove?.(null);
      }}
      onWheel={(e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.14 : 0.88;
        setView((v) => ({ ...v, zoom: Math.max(0.75, Math.min(6, v.zoom * factor)) }));
      }}
    />
  );
}

export function AtlasCanvas({
  lines,
  partnerLines = null,
  groupLines,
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
  onProjectionChange,
  mode = 'studio',
  spinNonce = 0,
  spinTarget = null,
  solarTerminator = null,
  showTerminator,
  parans,
  showParans = false,
  localSpaceRays,
  showLocalSpace = false,
  transitLines,
  showTransits = false,
  journeyArcs,
  lifeMapPins,
  showNightLights = true,
  showMapControls = true,
  showLineInspector = true,
  rightInsetPx = 0,
  clickedPin = null,
}: AtlasCanvasProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const backdropCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const mapReadyRef = useRef(false);
  const reticleBloomRef = useRef<ReticleBloomState | null>(null);
  const reticleRafRef = useRef<number>(0);
  const idlePausedUntilRef = useRef<number>(0);
  const modeTransitionUntilRef = useRef<number>(0);
  const pendingFocusRef = useRef<MapFocusCommand | null>(null);
  const lastHandledFocusNonceRef = useRef<number>(0);
  const isSpinningRef = useRef(false);
  const prevModeRef = useRef<AtlasMode>(mode);
  const prevSpinNonceRef = useRef<number>(spinNonce);
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);

  const fallbackActionsRef = useRef<{
    zoomIn: () => void;
    zoomOut: () => void;
    reset: () => void;
    centerOn: (lat: number, lon: number, zoom?: number) => void;
  } | null>(null);

  const [useFallback2D, setUseFallback2D] = useState<boolean>(() => !detectWebGLSupport());
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 1280, height: 800 });

  const effectiveShowTerminator = showTerminator ?? Boolean(solarTerminator);

  useEffect(() => {
    onRendererModeChange?.(useFallback2D ? 'canvas2d' : 'webgl');
  }, [useFallback2D, onRendererModeChange]);

  // Measure wrapper for backdrop & overlay canvases
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const updateSize = (w: number, h: number) => {
      if (w > 0 && h > 0) {
        setViewportSize((prev) =>
          Math.abs(prev.width - w) < 1 && Math.abs(prev.height - h) < 1
            ? prev
            : { width: w, height: h },
        );
      }
    };
    const rect = el.getBoundingClientRect();
    updateSize(rect.width, rect.height);

    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r) updateSize(r.width, r.height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Draw deep-space Starfield & Milky Way / Archival Vellum backdrop canvas
  useEffect(() => {
    const canvas = backdropCanvasRef.current;
    if (!canvas) return;
    drawBackdropCanvas(canvas, viewportSize.width, viewportSize.height, theme, projection, mode);
  }, [viewportSize, theme, projection, mode]);

  // Memoized GeoJSON sources
  const graticuleData = useMemo(() => buildGraticuleGeoJSON(), []);
  const nightLightsData = useMemo(() => buildNightLightsGeoJSON(nightLights), []);

  const primaryLinesGeo = useMemo(
    () => buildPlanetaryLinesGeoJSON(lines, visiblePlanets, visibleAngles, 'primary', theme),
    [lines, visiblePlanets, visibleAngles, theme],
  );

  const partnerLinesGeo = useMemo(
    () =>
      partnerLines
        ? buildPlanetaryLinesGeoJSON(partnerLines, visiblePlanets, visibleAngles, 'partner', theme)
        : { type: 'FeatureCollection' as const, features: [] },
    [partnerLines, visiblePlanets, visibleAngles, theme],
  );

  const groupLinesGeo = useMemo(
    () => buildGroupLinesGeoJSON(groupLines, visiblePlanets, visibleAngles, theme),
    [groupLines, visiblePlanets, visibleAngles, theme],
  );

  const sensitivityGeo = useMemo(
    () =>
      showSensitivityBands
        ? buildSensitivityGeoJSON(sensitivity, visiblePlanets, visibleAngles, theme)
        : {
            lines: { type: 'FeatureCollection' as const, features: [] },
            ribbons: { type: 'FeatureCollection' as const, features: [] },
          },
    [showSensitivityBands, sensitivity, visiblePlanets, visibleAngles, theme],
  );

  const terminatorGeo = useMemo(
    () => buildSolarTerminatorGeoJSON(effectiveShowTerminator ? solarTerminator : null),
    [effectiveShowTerminator, solarTerminator],
  );

  const paransGeo = useMemo(
    () =>
      buildParansGeoJSON(
        showParans ? parans : undefined,
        selectedCity?.lat ?? null,
        theme,
      ),
    [showParans, parans, selectedCity?.lat, theme],
  );

  const localSpaceGeo = useMemo(
    () =>
      buildLocalSpaceGeoJSON(
        showLocalSpace ? localSpaceRays : undefined,
        visiblePlanets,
        theme,
      ),
    [showLocalSpace, localSpaceRays, visiblePlanets, theme],
  );

  const transitLinesGeo = useMemo(
    () =>
      buildTransitLinesGeoJSON(
        showTransits ? transitLines : undefined,
        visibleAngles,
        theme,
      ),
    [showTransits, transitLines, visibleAngles, theme],
  );

  const journeyArcsGeo = useMemo(() => buildJourneyArcsGeoJSON(journeyArcs), [journeyArcs]);

  const compareArcGeo = useMemo(
    () =>
      showCompare
        ? buildCompareArcGeoJSON(compareCityA, compareCityB)
        : { type: 'FeatureCollection' as const, features: [] },
    [showCompare, compareCityA, compareCityB],
  );

  const markersGeo = useMemo(
    () =>
      buildCityMarkersGeoJSON({
        topCities,
        birthplace,
        selectedCity,
        compareCityA,
        compareCityB,
        showCompare,
        lifeMapPins,
        clickedPin,
      }),
    [
      topCities,
      birthplace,
      selectedCity,
      compareCityA,
      compareCityB,
      showCompare,
      lifeMapPins,
      clickedPin,
    ],
  );

  const activeLineId =
    inspectedLineId ?? (hoverInfo?.kind === 'line' ? hoverInfo.lineId ?? null : null);

  const callbacksRef = useRef({ onInspectLine, onSelectCity, onGlobeClick, onCursorMove });
  callbacksRef.current = { onInspectLine, onSelectCity, onGlobeClick, onCursorMove };

  const latestGeoRef = useRef({
    primaryLinesGeo,
    partnerLinesGeo,
    groupLinesGeo,
    sensitivityGeo,
    terminatorGeo,
    paransGeo,
    localSpaceGeo,
    transitLinesGeo,
    journeyArcsGeo,
    compareArcGeo,
    markersGeo,
  });
  latestGeoRef.current = {
    primaryLinesGeo,
    partnerLinesGeo,
    groupLinesGeo,
    sensitivityGeo,
    terminatorGeo,
    paransGeo,
    localSpaceGeo,
    transitLinesGeo,
    journeyArcsGeo,
    compareArcGeo,
    markersGeo,
  };

  // Overlay state ref so map.on('render') always reads fresh values with zero stale closures
  const overlayStateRef = useRef({
    theme,
    projection,
    mode,
    lines,
    visiblePlanets,
    visibleAngles,
    activeLineId,
    topCities,
    selectedCity,
    birthplace,
    compareCityA,
    compareCityB,
    showCompare,
    lifeMapPins,
    clickedPin,
    solarTerminator,
    showTerminator: effectiveShowTerminator,
    parans,
    showParans,
    rightInsetPx,
  });
  overlayStateRef.current = {
    theme,
    projection,
    mode,
    lines,
    visiblePlanets,
    visibleAngles,
    activeLineId,
    topCities,
    selectedCity,
    birthplace,
    compareCityA,
    compareCityB,
    showCompare,
    lifeMapPins,
    clickedPin,
    solarTerminator,
    showTerminator: effectiveShowTerminator,
    parans,
    showParans,
    rightInsetPx,
  };

  // Paint the synchronized High-DPI Cartographic Typography Overlay over the WebGL map
  const paintWebGLOverlay = useCallback(() => {
    const map = mapRef.current;
    const canvas = overlayCanvasRef.current;
    if (!map || !canvas || !mapReadyRef.current) return;

    const container = map.getContainer();
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width <= 0 || height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(width * dpr);
    const targetH = Math.round(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const s = overlayStateRef.current;
    const center = map.getCenter();
    const zoom = map.getZoom();
    const isGlobe = s.projection === 'globe';
    const internalTransform = (map as unknown as {
      transform?: { isLocationOccluded?: (ll: maplibregl.LngLat) => boolean };
    }).transform;

    const project = (lon: number, lat: number) => {
      if (isGlobe) {
        const dot = globeFrontDot(lon, lat, center.lng, center.lat);
        if (dot <= 0.08 && zoom < 5.5) {
          return { x: -9999, y: -9999, visible: false, fade: 0, dot };
        }
        if (internalTransform?.isLocationOccluded) {
          try {
            if (internalTransform.isLocationOccluded(new maplibregl.LngLat(lon, lat))) {
              return { x: -9999, y: -9999, visible: false, fade: 0, dot };
            }
          } catch {
            // Fall back to dot-product hemisphere culling
          }
        }
        const pt = map.project([lon, lat]);
        const fade = zoom >= 5.5 ? 1 : smoothstep(0.08, 0.34, dot);
        return {
          x: pt.x,
          y: pt.y,
          visible: Number.isFinite(pt.x) && Number.isFinite(pt.y),
          fade,
          dot,
        };
      }
      const pt = map.project([lon, lat]);
      return {
        x: pt.x,
        y: pt.y,
        visible: Number.isFinite(pt.x) && Number.isFinite(pt.y),
        fade: 1,
        dot: 1,
      };
    };

    // Measure exact screen-space 3D globe silhouette circle for limb halo & watermark bounds
    let globeSilhouette: GlobeSilhouette | null = null;
    if (isGlobe && zoom < 3.4) {
      const centerPt = map.project(center);
      if (Number.isFinite(centerPt.x) && Number.isFinite(centerPt.y)) {
        const lat0 = (center.lat * Math.PI) / 180;
        const lon0 = (center.lng * Math.PI) / 180;
        const sinLat0 = Math.sin(lat0);
        const cosLat0 = Math.cos(lat0);
        let maxR = 0;
        const sampleAngles = [48, 56, 63, 69, 74, 78, 81, 84, 86.5, 88.5];
        for (const deg of sampleAngles) {
          const delta = (deg * Math.PI) / 180;
          const sinD = Math.sin(delta);
          const cosD = Math.cos(delta);
          const sinLat2 = sinLat0 * cosD;
          const lat2 = Math.asin(Math.max(-1, Math.min(1, sinLat2)));
          const lon2 = lon0 + Math.atan2(sinD * cosLat0, cosD - sinLat0 * sinLat2);
          const testLon = (((((lon2 * 180) / Math.PI) + 180) % 360) + 360) % 360 - 180;
          const testLat = (lat2 * 180) / Math.PI;
          if (internalTransform?.isLocationOccluded) {
            try {
              if (internalTransform.isLocationOccluded(new maplibregl.LngLat(testLon, testLat))) {
                continue;
              }
            } catch {
              // Ignore occlusion error
            }
          }
          const sp = map.project([testLon, testLat]);
          if (Number.isFinite(sp.x) && Number.isFinite(sp.y)) {
            const dist = Math.hypot(sp.x - centerPt.x, sp.y - centerPt.y);
            if (dist > maxR && dist < Math.max(width, height)) {
              maxR = dist;
            }
          }
        }
        if (maxR > 60) {
          globeSilhouette = { cx: centerPt.x, cy: centerPt.y, r: maxR };
        }
      }
    }

    renderCartographicOverlay({
      ctx,
      width,
      height,
      zoom,
      centerLon: center.lng,
      centerLat: center.lat,
      isGlobe,
      globeSilhouette,
      project,
      theme: s.theme,
      mode: s.mode,
      lines: s.lines,
      visiblePlanets: s.visiblePlanets,
      visibleAngles: s.visibleAngles,
      activeLineId: s.activeLineId,
      topCities: s.topCities,
      selectedCity: s.selectedCity,
      birthplace: s.birthplace,
      compareCityA: s.compareCityA,
      compareCityB: s.compareCityB,
      showCompare: s.showCompare,
      lifeMapPins: s.lifeMapPins,
      clickedPin: s.clickedPin,
      solarTerminator: s.solarTerminator,
      showTerminator: s.showTerminator,
      parans: s.parans,
      showParans: s.showParans,
      rightInsetPx: s.rightInsetPx,
      reticleBloom: reticleBloomRef.current,
    });
  }, []);

  // Trigger brief bloom animation loop when a reticle bloom is active
  const startReticleBloom = useCallback(
    (lat: number, lon: number) => {
      if (prefersReducedMotion()) return;
      cancelAnimationFrame(reticleRafRef.current);
      reticleBloomRef.current = {
        lat,
        lon,
        startTime: performance.now(),
        durationMs: 950,
      };
      const step = () => {
        const bloom = reticleBloomRef.current;
        if (!bloom) return;
        paintWebGLOverlay();
        if (performance.now() - bloom.startTime < bloom.durationMs) {
          reticleRafRef.current = requestAnimationFrame(step);
        } else {
          reticleBloomRef.current = null;
          paintWebGLOverlay();
        }
      };
      reticleRafRef.current = requestAnimationFrame(step);
    },
    [paintWebGLOverlay],
  );

  // Mount MapLibre GL v5 WebGL Globe & Atlas
  useEffect(() => {
    if (useFallback2D || !containerRef.current) return;

    const initW = containerRef.current.clientWidth || 1280;
    const initH = containerRef.current.clientHeight || 800;
    const initialZoom = computeResponsiveDefaultZoom(initW, initH, projection, mode);

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: createBaseMapStyle(graticuleData, nightLightsData, theme, projection, showNightLights),
        center: [-18, 22],
        zoom: initialZoom,
        minZoom: 0.45,
        maxZoom: 8.5,
        attributionControl: false,
        renderWorldCopies: true,
        canvasContextAttributes: {
          alpha: true,
          antialias: true,
        },
      });
    } catch {
      setUseFallback2D(true);
      return;
    }

    mapRef.current = map;

    const handleWebGLError = (e: { error?: { message?: string } }) => {
      const msg = e?.error?.message?.toLowerCase() ?? '';
      if (msg.includes('webgl') || msg.includes('context')) {
        setUseFallback2D(true);
      }
    };
    map.on('error', handleWebGLError);

    const hydrateSources = () => {
      const g = latestGeoRef.current;
      (map.getSource('planetary-lines') as maplibregl.GeoJSONSource | undefined)?.setData(g.primaryLinesGeo);
      (map.getSource('partner-lines') as maplibregl.GeoJSONSource | undefined)?.setData(g.partnerLinesGeo);
      (map.getSource('group-lines') as maplibregl.GeoJSONSource | undefined)?.setData(g.groupLinesGeo);
      (map.getSource('sensitivity-lines') as maplibregl.GeoJSONSource | undefined)?.setData(g.sensitivityGeo.lines);
      (map.getSource('sensitivity-ribbons') as maplibregl.GeoJSONSource | undefined)?.setData(g.sensitivityGeo.ribbons);
      (map.getSource('solar-night') as maplibregl.GeoJSONSource | undefined)?.setData(g.terminatorGeo.night);
      (map.getSource('solar-terminator') as maplibregl.GeoJSONSource | undefined)?.setData(g.terminatorGeo.line);
      (map.getSource('solar-subsolar') as maplibregl.GeoJSONSource | undefined)?.setData(g.terminatorGeo.subsolar);
      (map.getSource('paran-points') as maplibregl.GeoJSONSource | undefined)?.setData(g.paransGeo.points);
      (map.getSource('paran-lat-band') as maplibregl.GeoJSONSource | undefined)?.setData(g.paransGeo.latitudeBand);
      (map.getSource('local-space') as maplibregl.GeoJSONSource | undefined)?.setData(g.localSpaceGeo);
      (map.getSource('transit-lines') as maplibregl.GeoJSONSource | undefined)?.setData(g.transitLinesGeo);
      (map.getSource('journey-arcs') as maplibregl.GeoJSONSource | undefined)?.setData(g.journeyArcsGeo);
      (map.getSource('compare-arc') as maplibregl.GeoJSONSource | undefined)?.setData(g.compareArcGeo);
      (map.getSource('city-markers') as maplibregl.GeoJSONSource | undefined)?.setData(g.markersGeo);
    };

    map.on('load', () => {
      mapReadyRef.current = true;
      try {
        map.setProjection({ type: overlayStateRef.current.projection });
        map.setSky(THEME_PAINTS[overlayStateRef.current.theme].sky);
      } catch {
        // Style already carries projection & sky
      }

      const w = map.getContainer().clientWidth || 1280;
      const h = map.getContainer().clientHeight || 800;

      // Apply right-spotlight framing if starting in Arrival desktop mode
      if (overlayStateRef.current.mode === 'arrival' && w >= 1024) {
        map.setPadding({
          left: Math.round(w * 0.32),
          right: 20,
          top: 20,
          bottom: 20,
        });
      } else if (overlayStateRef.current.rightInsetPx > 0) {
        map.setPadding({
          left: 0,
          right: overlayStateRef.current.rightInsetPx,
          top: 0,
          bottom: 0,
        });
      }

      hydrateSources();

      // Execute any initial focusCommand that arrived before WebGL map load completed (e.g. Studio entry)
      const pending = pendingFocusRef.current;
      if (pending && pending.nonce !== lastHandledFocusNonceRef.current) {
        pendingFocusRef.current = null;
        lastHandledFocusNonceRef.current = pending.nonce;
        const reduced = prefersReducedMotion();
        const padRight = overlayStateRef.current.rightInsetPx;
        const proj = overlayStateRef.current.projection;
        const baseStudioZoom = computeResponsiveDefaultZoom(w, h, proj, overlayStateRef.current.mode);

        if (pending.kind === 'point' && pending.lat !== undefined && pending.lon !== undefined) {
          const requestedZoom = pending.zoom ?? baseStudioZoom;
          // Preserve full commanding 3D globe silhouette on Studio entry (zoom <= 2.5), while honoring deep city flies
          const entryZoom =
            proj === 'globe' && requestedZoom <= 2.5
              ? Math.min(requestedZoom, baseStudioZoom + 0.08)
              : requestedZoom;
          modeTransitionUntilRef.current = performance.now() + (reduced ? 0 : 1000);
          map.easeTo({
            center: [pending.lon, pending.lat],
            zoom: entryZoom,
            padding: { left: 0, right: padRight, top: 0, bottom: 0 },
            duration: reduced ? 0 : 880,
            essential: true,
          });
        } else if (pending.kind === 'bounds' && pending.bounds) {
          map.fitBounds(pending.bounds, {
            padding: { top: 90, bottom: 100, left: 60, right: Math.max(60, padRight + 40) },
            maxZoom: 4.4,
            duration: reduced ? 0 : 720,
          });
        }
      }

      paintWebGLOverlay();
    });

    map.on('render', paintWebGLOverlay);
    map.on('move', paintWebGLOverlay);
    map.on('resize', paintWebGLOverlay);

    // Pause idle rotation whenever user drags or scrolls
    const pauseIdle = () => {
      idlePausedUntilRef.current = performance.now() + 4500;
    };
    map.on('dragstart', pauseIdle);
    map.on('wheel', pauseIdle);
    map.on('touchstart', pauseIdle);

    map.on('mousedown', (e) => {
      pointerDownRef.current = { x: e.point.x, y: e.point.y };
      pauseIdle();
    });

    map.on('mousemove', (e) => {
      if (Number.isFinite(e.lngLat.lat) && Number.isFinite(e.lngLat.lng)) {
        callbacksRef.current.onCursorMove?.({ lat: e.lngLat.lat, lon: e.lngLat.lng });
      }

      const cityHits = map.queryRenderedFeatures(e.point, {
        layers: [
          'markers-top-ring',
          'markers-compare-a',
          'markers-compare-b',
          'markers-birthplace-ring',
          'markers-lifemap',
        ],
      });
      if (cityHits.length > 0) {
        const props = cityHits[0].properties as Record<string, string | number>;
        map.getCanvas().style.cursor = 'pointer';
        setHoverInfo({
          x: e.point.x,
          y: e.point.y,
          kind: 'city',
          cityLabel: String(props.label ?? props.name ?? ''),
          citySub: props.score
            ? `${props.country} — Index ${props.score}`
            : String(props.country ?? ''),
        });
        return;
      }

      if (overlayStateRef.current.showParans) {
        const paranHits = map.queryRenderedFeatures(e.point, { layers: ['paran-points-hit'] });
        if (paranHits.length > 0) {
          const props = paranHits[0].properties as Record<string, string | number>;
          map.getCanvas().style.cursor = 'pointer';
          setHoverInfo({
            x: e.point.x,
            y: e.point.y,
            kind: 'paran',
            paranLabel: String(props.label ?? 'Paran Crossing'),
            paranSub: `Latitude ${Number(props.lat ?? 0).toFixed(2)}° · ${String(props.tone ?? '')}`,
          });
          return;
        }
      }

      const lineHits = map.queryRenderedFeatures(e.point, { layers: ['lines-hit'] });
      if (lineHits.length > 0) {
        const props = lineHits[0].properties as Record<string, string>;
        map.getCanvas().style.cursor = 'pointer';
        setHoverInfo({
          x: e.point.x,
          y: e.point.y,
          kind: 'line',
          lineId: props.lineId,
          planet: props.planet as Planet,
          angle: props.angle as Angle,
        });
      } else {
        map.getCanvas().style.cursor = '';
        setHoverInfo(null);
      }
    });

    map.on('mouseout', () => {
      setHoverInfo(null);
      callbacksRef.current.onCursorMove?.(null);
    });

    map.on('click', (e) => {
      // Ignore drag-release clicks
      if (pointerDownRef.current) {
        const dist = Math.hypot(
          e.point.x - pointerDownRef.current.x,
          e.point.y - pointerDownRef.current.y,
        );
        if (dist > 6) return;
      }

      const cityHits = map.queryRenderedFeatures(e.point, {
        layers: ['markers-top-ring', 'markers-compare-a', 'markers-compare-b', 'markers-lifemap'],
      });
      if (cityHits.length > 0) {
        const id = String(cityHits[0].properties?.id ?? '');
        if (id && id !== '__birthplace__' && id !== '__clicked__') {
          callbacksRef.current.onSelectCity(id);
          return;
        }
      }

      const lineHits = map.queryRenderedFeatures(e.point, { layers: ['lines-hit'] });
      if (lineHits.length > 0) {
        const lineId = String(lineHits[0].properties?.lineId ?? '');
        if (lineId) {
          callbacksRef.current.onInspectLine(lineId);
          return;
        }
      }

      callbacksRef.current.onInspectLine(null);

      // Fire onGlobeClick for anywhere on Earth (skip space clicks outside the sphere)
      if (Number.isFinite(e.lngLat.lat) && Number.isFinite(e.lngLat.lng)) {
        const lon = ((((e.lngLat.lng + 180) % 360) + 360) % 360) - 180;
        const lat = Math.max(-85, Math.min(85, e.lngLat.lat));
        if (overlayStateRef.current.projection === 'globe') {
          const c = map.getCenter();
          // Verify click actually landed on the visible hemisphere of the sphere
          if (globeFrontDot(lon, lat, c.lng, c.lat) > -0.05) {
            callbacksRef.current.onGlobeClick?.({ lat, lon });
          }
        } else {
          callbacksRef.current.onGlobeClick?.({ lat, lon });
        }
      }
    });

    return () => {
      cancelAnimationFrame(reticleRafRef.current);
      mapReadyRef.current = false;
      map.remove();
      mapRef.current = null;
    };
    // Mount once per fallback mode toggle; theme/projection/sources update dynamically!
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useFallback2D, graticuleData, nightLightsData]);

  // Smoothly switch 3D Globe <-> 2D Engraved Atlas (`mercator`)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    try {
      map.setProjection({ type: projection });
      map.setSky(THEME_PAINTS[theme].sky);
    } catch {
      // Ignore transition guard
    }
    paintWebGLOverlay();
  }, [projection, theme, paintWebGLOverlay]);

  // Dynamically re-paint MapLibre material world on `nocturne` <-> `parchment` switch
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    const p = THEME_PAINTS[theme];
    const isParchment = theme === 'parchment';

    const safeSet = (layer: string, prop: string, val: unknown) => {
      if (map.getLayer(layer)) {
        map.setPaintProperty(layer, prop, val);
      }
    };

    try {
      map.setSky(p.sky);
    } catch {
      // Ignore if sky unsupported
    }

    safeSet('ocean-bg', 'background-color', p.ocean);
    safeSet('graticule-minor', 'line-color', p.graticuleMinor);
    safeSet('graticule-minor', 'line-opacity', p.graticuleMinorOpacity);
    safeSet('graticule-major', 'line-color', p.graticuleMajor);
    safeSet('graticule-major', 'line-opacity', p.graticuleMajorOpacity);
    safeSet('land-fill', 'fill-color', p.land);
    safeSet('land-coast-outer', 'line-color', p.coastOuter);
    safeSet('land-coast-outer', 'line-opacity', p.coastOuterOpacity);
    safeSet('land-coast', 'line-color', p.coast);
    safeSet('land-coast', 'line-opacity', p.coastOpacity);

    const lightsVisible = !isParchment && showNightLights;
    safeSet(
      'night-lights-halo',
      'circle-opacity',
      lightsVisible ? ['interpolate', ['linear'], ['get', 'intensity'], 0.2, 0.08, 1.0, 0.28] : 0,
    );
    safeSet(
      'night-lights-core',
      'circle-opacity',
      lightsVisible ? ['interpolate', ['linear'], ['get', 'intensity'], 0.2, 0.22, 1.0, 0.72] : 0,
    );

    safeSet('solar-night-fill', 'fill-color', p.nightShadow);
    safeSet('solar-night-fill', 'fill-opacity', p.nightShadowOpacity);
    safeSet('solar-terminator-glow', 'line-color', p.terminatorGlow);
    safeSet('solar-terminator-line', 'line-color', p.terminatorLine);
    safeSet('paran-lat-band-line', 'line-color', isParchment ? '#9C6B14' : '#E7C785');
    safeSet('partner-lines-stroke', 'line-color', p.partnerColor);
    safeSet('journey-arcs-glow', 'line-color', isParchment ? '#A6681B' : '#E8C170');
    safeSet('journey-arcs-glow', 'line-opacity', isParchment ? 0.24 : 0.36);
    safeSet('journey-arcs-lived', 'line-color', isParchment ? '#9C6216' : '#F1CE7E');
    safeSet('journey-arcs-visited', 'line-color', isParchment ? '#A6681B' : '#E8C170');
    safeSet('journey-arcs-dream', 'line-color', isParchment ? '#9E3E55' : '#E7B482');
    safeSet('compare-arc-glow', 'line-color', p.compareArc);
    safeSet('compare-arc-line', 'line-color', p.compareArc);
    safeSet('compare-arc-line', 'line-opacity', p.compareArcOpacity);
    safeSet('markers-lifemap', 'circle-color', p.pinBg);
    safeSet('markers-top-ring', 'circle-color', p.pinBg);
    safeSet('markers-top-ring', 'circle-stroke-color', p.pinStroke);
    safeSet('markers-top-core', 'circle-color', p.pinCore);
    safeSet(
      'markers-birthplace-ring',
      'circle-stroke-color',
      isParchment ? '#7A541C' : '#F2EDE2',
    );
    safeSet('markers-selected-ring', 'circle-color', p.selectedFill);
    safeSet('markers-selected-ring', 'circle-stroke-color', p.selectedStroke);
    safeSet(
      'markers-clicked-ring',
      'circle-stroke-color',
      isParchment ? '#A63A2B' : '#E7C785',
    );

    paintWebGLOverlay();
  }, [theme, showNightLights, paintWebGLOverlay]);

  // Update GeoJSON sources smoothly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    (map.getSource('planetary-lines') as maplibregl.GeoJSONSource | undefined)?.setData(primaryLinesGeo);
    paintWebGLOverlay();
  }, [primaryLinesGeo, paintWebGLOverlay]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    (map.getSource('partner-lines') as maplibregl.GeoJSONSource | undefined)?.setData(partnerLinesGeo);
  }, [partnerLinesGeo]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    (map.getSource('group-lines') as maplibregl.GeoJSONSource | undefined)?.setData(groupLinesGeo);
  }, [groupLinesGeo]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    (map.getSource('sensitivity-lines') as maplibregl.GeoJSONSource | undefined)?.setData(sensitivityGeo.lines);
    (map.getSource('sensitivity-ribbons') as maplibregl.GeoJSONSource | undefined)?.setData(sensitivityGeo.ribbons);
  }, [sensitivityGeo]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    (map.getSource('solar-night') as maplibregl.GeoJSONSource | undefined)?.setData(terminatorGeo.night);
    (map.getSource('solar-terminator') as maplibregl.GeoJSONSource | undefined)?.setData(terminatorGeo.line);
    (map.getSource('solar-subsolar') as maplibregl.GeoJSONSource | undefined)?.setData(terminatorGeo.subsolar);
    paintWebGLOverlay();
  }, [terminatorGeo, paintWebGLOverlay]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    (map.getSource('paran-points') as maplibregl.GeoJSONSource | undefined)?.setData(paransGeo.points);
    (map.getSource('paran-lat-band') as maplibregl.GeoJSONSource | undefined)?.setData(paransGeo.latitudeBand);
    paintWebGLOverlay();
  }, [paransGeo, paintWebGLOverlay]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    (map.getSource('local-space') as maplibregl.GeoJSONSource | undefined)?.setData(localSpaceGeo);
  }, [localSpaceGeo]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    (map.getSource('transit-lines') as maplibregl.GeoJSONSource | undefined)?.setData(transitLinesGeo);
  }, [transitLinesGeo]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    (map.getSource('journey-arcs') as maplibregl.GeoJSONSource | undefined)?.setData(journeyArcsGeo);
  }, [journeyArcsGeo]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    (map.getSource('compare-arc') as maplibregl.GeoJSONSource | undefined)?.setData(compareArcGeo);
  }, [compareArcGeo]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    (map.getSource('city-markers') as maplibregl.GeoJSONSource | undefined)?.setData(markersGeo);
    paintWebGLOverlay();
  }, [markersGeo, paintWebGLOverlay]);

  // Focus Spotlight: hovering/selecting any line dims all others cleanly to ~0.12
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;
    const baseGlow = THEME_PAINTS[theme].glowOpacity;

    if (map.getLayer('lines-glow')) {
      if (activeLineId) {
        map.setPaintProperty('lines-glow', 'line-opacity', [
          'case',
          ['==', ['get', 'lineId'], activeLineId],
          theme === 'parchment' ? 0.24 : 0.38,
          0.025,
        ]);
        map.setPaintProperty('lines-glow', 'line-width', [
          'case',
          ['==', ['get', 'lineId'], activeLineId],
          10.5,
          4.5,
        ]);
      } else {
        map.setPaintProperty('lines-glow', 'line-opacity', baseGlow);
        map.setPaintProperty('lines-glow', 'line-width', 6.4);
      }
    }

    for (const layerId of ANGLE_LAYER_IDS) {
      if (!map.getLayer(layerId)) continue;
      if (activeLineId) {
        map.setPaintProperty(layerId, 'line-opacity', [
          'case',
          ['==', ['get', 'lineId'], activeLineId],
          1,
          0.12,
        ]);
        map.setPaintProperty(layerId, 'line-width', [
          'case',
          ['==', ['get', 'lineId'], activeLineId],
          3.2,
          1.45,
        ]);
      } else {
        map.setPaintProperty(layerId, 'line-opacity', layerId === 'lines-mc' ? 0.92 : 0.9);
        map.setPaintProperty(layerId, 'line-width', layerId === 'lines-mc' ? 2.05 : 1.8);
      }
    }
    paintWebGLOverlay();
  }, [activeLineId, theme, paintWebGLOverlay]);

  // Smooth idle rotation during `mode === 'arrival'` (respects reduced motion & pauses on interaction)
  useEffect(() => {
    if (useFallback2D || mode !== 'arrival' || prefersReducedMotion()) return;

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (ts: number) => {
      const dt = Math.min(48, ts - lastTs);
      lastTs = ts;
      const map = mapRef.current;
      if (
        map &&
        mapReadyRef.current &&
        !isSpinningRef.current &&
        ts >= idlePausedUntilRef.current &&
        !map.isMoving()
      ) {
        const c = map.getCenter();
        const nextLng = ((((c.lng + dt * 0.0055) + 180) % 360) + 360) % 360 - 180;
        map.jumpTo({ center: [nextLng, c.lat] });
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode, useFallback2D]);

  // Choreographed `arrival` <-> `studio` camera transition & right-panel padding sync
  useEffect(() => {
    if (useFallback2D) return;
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) {
      prevModeRef.current = mode;
      return;
    }

    const w = map.getContainer().clientWidth || 1280;
    const h = map.getContainer().clientHeight || 800;
    const reduced = prefersReducedMotion();

    if (prevModeRef.current === 'arrival' && mode === 'studio') {
      const target =
        selectedCity ?? topCities[0]?.city ?? birthplace ?? { lat: 24, lon: 10 };
      const targetZoom = computeResponsiveDefaultZoom(w, h, projection, 'studio');
      modeTransitionUntilRef.current = performance.now() + (reduced ? 0 : 1380);
      map.flyTo({
        center: [target.lon, target.lat],
        zoom: Math.max(targetZoom, projection === 'globe' ? 1.92 : 1.55),
        padding: { left: 0, right: rightInsetPx, top: 0, bottom: 0 },
        duration: reduced ? 0 : 1220,
        essential: true,
      });
    } else if (prevModeRef.current === 'studio' && mode === 'arrival') {
      modeTransitionUntilRef.current = performance.now() + (reduced ? 0 : 900);
      map.easeTo({
        zoom: computeResponsiveDefaultZoom(w, h, projection, 'arrival'),
        padding:
          w >= 1024
            ? { left: Math.round(w * 0.32), right: 20, top: 20, bottom: 20 }
            : { left: 0, right: 0, top: 0, bottom: 0 },
        duration: reduced ? 0 : 820,
      });
    } else if (mode === 'studio') {
      // Do not cancel an in-flight arrival -> studio choreographed flyTo reveal
      if (performance.now() >= modeTransitionUntilRef.current) {
        map.easeTo({
          padding: { left: 0, right: rightInsetPx, top: 0, bottom: 0 },
          duration: reduced ? 0 : 320,
        });
      }
    }

    prevModeRef.current = mode;
  }, [mode, rightInsetPx, projection, selectedCity, topCities, birthplace, useFallback2D]);

  // Dramatic `spinNonce` Globe Spin Ritual (~1.3s smooth rotation + landing brass reticle bloom!)
  useEffect(() => {
    if (spinNonce <= prevSpinNonceRef.current || spinNonce === 0) return;
    prevSpinNonceRef.current = spinNonce;
    if (useFallback2D) return;

    const map = mapRef.current;
    if (!map || !mapReadyRef.current) return;

    const target =
      spinTarget ?? selectedCity ?? topCities[0]?.city ?? { lat: 38.72, lon: -9.14 };
    const startCenter = map.getCenter();
    const startZoom = map.getZoom();
    const targetZoom = projection === 'globe' ? 3.1 : 3.4;

    if (prefersReducedMotion()) {
      map.jumpTo({
        center: [target.lon, target.lat],
        zoom: targetZoom,
        padding: { left: 0, right: rightInsetPx, top: 0, bottom: 0 },
      });
      paintWebGLOverlay();
      return;
    }

    isSpinningRef.current = true;
    const durationMs = 1300;
    const startTime = performance.now();

    // Rotate forward by at least 210° across the sphere for genuine horological globe spin drama
    let deltaLon = target.lon - startCenter.lng;
    while (deltaLon < 190) deltaLon += 360;
    if (deltaLon > 440) deltaLon -= 360;

    const startLat = startCenter.lat;
    const deltaLat = target.lat - startLat;
    const dipZoom = Math.max(0.95, Math.min(startZoom, 1.35));

    let rafId = 0;
    const animateSpin = (now: number) => {
      const rawT = Math.min(1, (now - startTime) / durationMs);
      // Smooth quintic ease-in-out
      const ease =
        rawT < 0.5
          ? 4 * rawT * rawT * rawT
          : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

      const curLon = ((((startCenter.lng + deltaLon * ease) + 180) % 360) + 360) % 360 - 180;
      const curLat = startLat + deltaLat * ease;
      // Zoom smoothly dips out mid-flight then swoops in onto the destination
      const zoomArc =
        rawT < 0.45
          ? startZoom + (dipZoom - startZoom) * smoothstep(0, 0.45, rawT)
          : dipZoom + (targetZoom - dipZoom) * smoothstep(0.45, 1, rawT);

      map.jumpTo({
        center: [curLon, curLat],
        zoom: zoomArc,
        padding: { left: 0, right: rightInsetPx, top: 0, bottom: 0 },
      });

      if (rawT < 1) {
        rafId = requestAnimationFrame(animateSpin);
      } else {
        isSpinningRef.current = false;
        startReticleBloom(target.lat, target.lon);
      }
    };

    rafId = requestAnimationFrame(animateSpin);
    return () => {
      cancelAnimationFrame(rafId);
      isSpinningRef.current = false;
    };
  }, [
    spinNonce,
    spinTarget,
    selectedCity,
    topCities,
    projection,
    rightInsetPx,
    useFallback2D,
    startReticleBloom,
    paintWebGLOverlay,
  ]);

  // Camera focus commands from HUD / Dossier
  useEffect(() => {
    if (!focusCommand || useFallback2D) return;
    const map = mapRef.current;
    if (!map || !mapReadyRef.current) {
      pendingFocusRef.current = focusCommand;
      return;
    }
    if (focusCommand.nonce === lastHandledFocusNonceRef.current) return;
    lastHandledFocusNonceRef.current = focusCommand.nonce;

    const reduced = prefersReducedMotion();
    const w = map.getContainer().clientWidth || 1280;
    const h = map.getContainer().clientHeight || 800;

    if (focusCommand.kind === 'reset') {
      map.easeTo({
        center: [-12, 20],
        zoom: computeResponsiveDefaultZoom(w, h, projection, mode),
        padding: { left: 0, right: rightInsetPx, top: 0, bottom: 0 },
        duration: reduced ? 0 : 620,
      });
    } else if (
      focusCommand.kind === 'point' &&
      focusCommand.lat !== undefined &&
      focusCommand.lon !== undefined
    ) {
      map.flyTo({
        center: [focusCommand.lon, focusCommand.lat],
        zoom: focusCommand.zoom ?? (projection === 'globe' ? 3.5 : 4.0),
        padding: { left: 0, right: rightInsetPx, top: 0, bottom: 0 },
        duration: reduced ? 0 : 880,
      });
      startReticleBloom(focusCommand.lat, focusCommand.lon);
    } else if (focusCommand.kind === 'bounds' && focusCommand.bounds) {
      map.fitBounds(focusCommand.bounds, {
        padding: {
          top: 90,
          bottom: 100,
          left: 60,
          right: Math.max(60, rightInsetPx + 40),
        },
        maxZoom: 4.4,
        duration: reduced ? 0 : 760,
      });
    }
  }, [focusCommand, useFallback2D, projection, mode, rightInsetPx, startReticleBloom]);

  const inspectedLine = useMemo(
    () => (inspectedLineId ? lines.find((l) => l.id === inspectedLineId) ?? null : null),
    [inspectedLineId, lines],
  );
  const inspectedReading = inspectedLine
    ? getLineInterpretation(inspectedLine.planet, inspectedLine.angle)
    : null;

  const handleZoomIn = () => {
    if (useFallback2D) fallbackActionsRef.current?.zoomIn();
    else mapRef.current?.zoomIn({ duration: 240 });
  };

  const handleZoomOut = () => {
    if (useFallback2D) fallbackActionsRef.current?.zoomOut();
    else mapRef.current?.zoomOut({ duration: 240 });
  };

  const handleResetView = () => {
    if (useFallback2D) {
      fallbackActionsRef.current?.reset();
    } else if (mapRef.current) {
      const w = mapRef.current.getContainer().clientWidth || 1280;
      const h = mapRef.current.getContainer().clientHeight || 800;
      mapRef.current.easeTo({
        center: [-12, 20],
        zoom: computeResponsiveDefaultZoom(w, h, projection, mode),
        padding: { left: 0, right: rightInsetPx, top: 0, bottom: 0 },
        duration: 560,
      });
    }
  };

  const handleCenterBirthplace = () => {
    if (!birthplace) return;
    if (useFallback2D) fallbackActionsRef.current?.centerOn(birthplace.lat, birthplace.lon, 2.2);
    else {
      mapRef.current?.flyTo({
        center: [birthplace.lon, birthplace.lat],
        zoom: 3.6,
        padding: { left: 0, right: rightInsetPx, top: 0, bottom: 0 },
        duration: 750,
      });
      startReticleBloom(birthplace.lat, birthplace.lon);
    }
  };

  const isParchment = theme === 'parchment';
  const surfaceBg = isParchment ? 'rgba(247, 241, 231, 0.92)' : 'rgba(9, 15, 30, 0.86)';
  const surfaceBorder = isParchment
    ? 'rgba(130, 104, 72, 0.34)'
    : 'rgba(207, 166, 91, 0.34)';
  const textInk = isParchment ? '#221B14' : '#F3EDE0';
  const textMuted = isParchment ? '#5E5143' : '#9AA9C4';
  const accentBrass = isParchment ? '#8F6422' : '#CFA65B';

  return (
    <div
      ref={wrapRef}
      className="atlas-map-wrap"
      data-theme={theme}
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        background: isParchment ? '#ECE2D2' : '#03060E',
      }}
    >
      {/* Layer 0: Deep-Space Starfield & Milky Way (Nocturne) or Archival Vellum (Parchment) */}
      <canvas
        ref={backdropCanvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />

      {/* Layer 1: Interactive 3D WebGL Globe / 2D Engraved Atlas (or Canvas2D Sphere Fallback) */}
      {!useFallback2D ? (
        <>
          <div
            ref={containerRef}
            className="atlas-map-container"
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 1,
              background: 'transparent',
            }}
            aria-label="Interactive 3D astrocartography observatory globe"
          />
          {/* Layer 2: Synchronized Zero-External-Dependency High-DPI Cartographic Typography Overlay */}
          <canvas
            ref={overlayCanvasRef}
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
              zIndex: 2,
            }}
          />
        </>
      ) : (
        <FallbackMap2D
          lines={lines}
          partnerLines={partnerLines}
          groupLines={groupLines}
          sensitivity={sensitivity}
          showSensitivityBands={showSensitivityBands}
          visiblePlanets={visiblePlanets}
          visibleAngles={visibleAngles}
          topCities={topCities}
          birthplace={birthplace}
          selectedCity={selectedCity}
          compareCityA={compareCityA}
          compareCityB={compareCityB}
          showCompare={showCompare}
          activeLineId={activeLineId}
          onHover={setHoverInfo}
          onInspectLine={onInspectLine}
          onSelectCity={onSelectCity}
          onGlobeClick={onGlobeClick}
          focusCommand={focusCommand}
          onCursorMove={onCursorMove}
          zoomActionRef={fallbackActionsRef}
          theme={theme}
          projection={projection}
          mode={mode}
          solarTerminator={solarTerminator}
          showTerminator={effectiveShowTerminator}
          parans={parans}
          showParans={showParans}
          localSpaceRays={localSpaceRays}
          showLocalSpace={showLocalSpace}
          transitLines={transitLines}
          showTransits={showTransits}
          journeyArcs={journeyArcs}
          lifeMapPins={lifeMapPins}
          clickedPin={clickedPin}
          showNightLights={showNightLights}
          rightInsetPx={rightInsetPx}
          spinNonce={spinNonce}
          spinTarget={spinTarget}
        />
      )}

      {/* Unobtrusive Bottom-Left Cartographic Micro-Controls (Desktop Studio Only) */}
      {showMapControls && mode === 'studio' && viewportSize.width >= 640 && (
        <div
          className="atlas-micro-controls"
          role="toolbar"
          aria-label="Map navigation controls"
          style={{
            position: 'absolute',
            left: 16,
            bottom: 18,
            zIndex: 12,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 2,
            padding: '4px 6px',
            borderRadius: 4,
            background: surfaceBg,
            border: `1px solid ${surfaceBorder}`,
            backdropFilter: 'blur(10px)',
            color: textInk,
            fontSize: 12,
          }}
        >
          <button
            type="button"
            className="map-hud-tools__btn"
            aria-label="Zoom in"
            onClick={handleZoomIn}
            style={{ color: textInk }}
          >
            <Plus size={14} />
          </button>
          <button
            type="button"
            className="map-hud-tools__btn"
            aria-label="Zoom out"
            onClick={handleZoomOut}
            style={{ color: textInk }}
          >
            <Minus size={14} />
          </button>
          <span
            aria-hidden="true"
            style={{ width: 1, height: 14, background: surfaceBorder, margin: '0 3px' }}
          />
          <button
            type="button"
            className="map-hud-tools__btn"
            title="Reset world view"
            onClick={handleResetView}
            style={{ color: textInk }}
          >
            <RotateCcw size={13} />
          </button>
          {birthplace && (
            <button
              type="button"
              className="map-hud-tools__btn"
              title={`Center on ${birthplace.name}`}
              onClick={handleCenterBirthplace}
              style={{ color: textInk }}
            >
              <LocateFixed size={13} />
            </button>
          )}
          {onProjectionChange && (
            <>
              <span
                aria-hidden="true"
                style={{ width: 1, height: 14, background: surfaceBorder, margin: '0 3px' }}
              />
              <button
                type="button"
                className="map-hud-tools__btn"
                title={projection === 'globe' ? 'Switch to 2D Engraved Atlas' : 'Switch to 3D Globe'}
                onClick={() => onProjectionChange(projection === 'globe' ? 'mercator' : 'globe')}
                style={{ color: accentBrass, fontWeight: 500 }}
              >
                {projection === 'globe' ? (
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    aria-hidden="true"
                  >
                    <path d="M1.5 3.5L5.5 2L10.5 3.8L14.5 2.2V12.5L10.5 14L5.5 12.2L1.5 13.8V3.5Z" />
                    <path d="M5.5 2V12.2M10.5 3.8V14" />
                  </svg>
                ) : (
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    aria-hidden="true"
                  >
                    <circle cx="8" cy="8" r="6.2" />
                    <ellipse cx="8" cy="8" rx="3" ry="6.2" />
                    <path d="M2 8H14" />
                  </svg>
                )}
                <span>{projection === 'globe' ? '2D' : '3D'}</span>
              </button>
            </>
          )}
          {viewportSize.width >= 640 && (
            <>
              <span
                aria-hidden="true"
                style={{ width: 1, height: 14, background: surfaceBorder, margin: '0 3px' }}
              />
              <span
                className="tabular"
                title="Active planetary lines rendered on the map"
                style={{
                  color: textMuted,
                  fontSize: 11,
                  padding: '0 6px 0 4px',
                  fontFamily: 'var(--font-mono, "Azeret Mono", monospace)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  whiteSpace: 'nowrap',
                }}
              >
                <Compass size={11} />
                {visiblePlanets.size * visibleAngles.size} lines
              </span>
            </>
          )}
        </div>
      )}

      {/* Theme-Aware Hover Callout Tooltip */}
      {hoverInfo && mode === 'studio' && (
        <div
          className="map-hover-tip"
          style={{
            position: 'absolute',
            zIndex: 25,
            pointerEvents: 'none',
            left: Math.max(
              14,
              Math.min(hoverInfo.x + 16, viewportSize.width - rightInsetPx - 290),
            ),
            top: Math.max(66, Math.min(hoverInfo.y - 16, viewportSize.height - 110)),
            background: surfaceBg,
            border: `1px solid ${surfaceBorder}`,
            color: textInk,
            borderRadius: 4,
            padding: '8px 11px',
            backdropFilter: 'blur(10px)',
            maxWidth: 270,
          }}
        >
          {hoverInfo.kind === 'line' && hoverInfo.planet && hoverInfo.angle ? (
            <>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  fontWeight: 600,
                  fontSize: 12.5,
                  color: textInk,
                }}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: getThemePlanetColor(hoverInfo.planet, theme),
                    flexShrink: 0,
                  }}
                />
                <span>
                  {PLANET_GLYPHS[hoverInfo.planet]} {hoverInfo.planet} {hoverInfo.angle}
                </span>
              </div>
              <div style={{ fontSize: 12, color: textMuted, marginTop: 3 }}>
                {getLineInterpretation(hoverInfo.planet, hoverInfo.angle).theme}
              </div>
              <div style={{ fontSize: 11, color: accentBrass, marginTop: 4 }}>
                Click line for full reading
              </div>
            </>
          ) : hoverInfo.kind === 'paran' ? (
            <>
              <div style={{ fontWeight: 600, fontSize: 12.5, color: accentBrass }}>
                {hoverInfo.paranLabel}
              </div>
              {hoverInfo.paranSub && (
                <div style={{ fontSize: 11.5, color: textMuted, marginTop: 2 }}>
                  {hoverInfo.paranSub}
                </div>
              )}
            </>
          ) : (
            <>
              <div style={{ fontWeight: 600, fontSize: 12.5, color: textInk }}>
                {hoverInfo.cityLabel}
              </div>
              {hoverInfo.citySub && (
                <div style={{ fontSize: 11.5, color: textMuted, marginTop: 2 }}>
                  {hoverInfo.citySub}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Engraved Planetary Line Inspector on Click (Positioned cleanly bottom-left) */}
      {showLineInspector && mode === 'studio' && inspectedLine && inspectedReading && (
        <aside
          className="line-inspector"
          aria-label={inspectedReading.title}
          style={{
            position: 'absolute',
            left: 16,
            bottom: viewportSize.width < 640 ? 132 : 66,
            zIndex: 24,
            width: Math.min(340, viewportSize.width - 32),
            maxHeight: '52vh',
            overflowY: 'auto',
            padding: '14px 16px',
            borderRadius: 4,
            background: surfaceBg,
            border: `1px solid ${surfaceBorder}`,
            backdropFilter: 'blur(12px)',
            color: textInk,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <span
                  style={{
                    color: getThemePlanetColor(inspectedLine.planet, theme),
                    fontSize: 16,
                    lineHeight: 1,
                  }}
                >
                  {PLANET_GLYPHS[inspectedLine.planet]}
                </span>
                <h3
                  style={{
                    margin: 0,
                    fontFamily: 'var(--font-serif, "EB Garamond", Georgia, serif)',
                    fontSize: 18,
                    fontWeight: 600,
                    color: textInk,
                  }}
                >
                  {inspectedReading.title}
                </h3>
              </div>
              <p style={{ margin: '3px 0 0', fontSize: 12, color: accentBrass }}>
                {inspectedReading.theme} — {ANGLE_STYLES[inspectedLine.angle].arena}
              </p>
            </div>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              aria-label="Close line inspector"
              onClick={() => onInspectLine(null)}
              style={{ color: textMuted, padding: 4 }}
            >
              <X size={15} />
            </button>
          </div>

          <p style={{ margin: '10px 0 8px', fontSize: 13, lineHeight: 1.55, color: textInk }}>
            {inspectedReading.energy}
          </p>

          <ul
            style={{
              margin: '0 0 10px',
              paddingLeft: 16,
              fontSize: 12.5,
              lineHeight: 1.5,
              color: textMuted,
            }}
          >
            {inspectedReading.opportunities.map((opp) => (
              <li key={opp} style={{ marginBottom: 4 }}>
                {opp}
              </li>
            ))}
          </ul>

          <div
            style={{
              fontSize: 12,
              lineHeight: 1.48,
              color: textMuted,
              paddingTop: 8,
              borderTop: `1px solid ${surfaceBorder}`,
            }}
          >
            <strong style={{ color: textInk, fontWeight: 500 }}>Balance note:</strong>{' '}
            {inspectedReading.watchouts}
          </div>

          <div
            className="tabular"
            style={{
              marginTop: 10,
              paddingTop: 8,
              borderTop: `1px solid ${surfaceBorder}`,
              display: 'flex',
              flexWrap: 'wrap',
              gap: '4px 12px',
              fontSize: 10.5,
              color: textMuted,
              fontFamily: 'var(--font-mono, "Azeret Mono", monospace)',
            }}
          >
            <span>RA {inspectedLine.raHours.toFixed(2)}h</span>
            <span>Dec {inspectedLine.decDeg.toFixed(2)}°</span>
            <span>GMST {inspectedLine.gmstHours.toFixed(2)}h</span>
            {birthplace && <span>Origin {formatCoordinate(birthplace.lat, birthplace.lon)}</span>}
          </div>
        </aside>
      )}
    </div>
  );
}
