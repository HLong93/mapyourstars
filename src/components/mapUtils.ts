import type { Feature, FeatureCollection, LineString, Point, Polygon } from 'geojson';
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
import { computeGreatCircleArc } from '../engine';
import {
  ANGLE_STYLES,
  PARCHMENT_PLANET_COLORS,
  PLANET_COLORS,
} from '../data/interpretations';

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

export interface PlanetaryFeatureProps {
  lineId: string;
  planet: Planet;
  angle: Angle;
  color: string;
  widthScale: number;
  isHorizon: boolean;
  layerKind: 'primary' | 'partner' | 'sensitivity' | 'group' | 'transit';
  sampleLabel?: string;
  groupId?: string;
}

export interface CityMarkerProps {
  id: string;
  name: string;
  country: string;
  kind:
    | 'top'
    | 'birthplace'
    | 'selected'
    | 'compareA'
    | 'compareB'
    | 'lived'
    | 'visited'
    | 'dream'
    | 'clicked';
  rank?: number;
  score?: number;
  label: string;
}

export interface ParanFeatureProps {
  id: string;
  planetA: Planet;
  angleA: Angle;
  planetB: Planet;
  angleB: Angle;
  lat: number;
  lon: number;
  tone: 'harmonious' | 'dynamic' | 'nuanced';
  color: string;
  isHighlighted: boolean;
  label: string;
}

export interface LocalSpaceFeatureProps {
  planet: Planet;
  azimuthDeg: number;
  color: string;
}

export interface NightLightFeatureProps {
  intensity: number;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/**
 * Resolves a planet's cartographic ink color for the active material world.
 */
export function getThemePlanetColor(planet: Planet, theme: AtlasTheme): string {
  return theme === 'parchment'
    ? PARCHMENT_PLANET_COLORS[planet]
    : PLANET_COLORS[planet].color;
}

/**
 * Generates an astronomical 15° graticule FeatureCollection with classified
 * major circles (Equator, Prime Meridian, Tropics of Cancer & Capricorn, Polar Circles).
 */
export function buildGraticuleGeoJSON(): FeatureCollection<
  LineString,
  { kind: 'major' | 'minor' }
> {
  const features: Feature<LineString, { kind: 'major' | 'minor' }>[] = [];

  // Meridians every 15 degrees (-180 to 180)
  for (let lon = -180; lon <= 180; lon += 15) {
    const coords: LngLat[] = [];
    for (let lat = -84; lat <= 84; lat += 6) {
      coords.push([lon, lat]);
    }
    features.push({
      type: 'Feature',
      properties: { kind: lon === 0 ? 'major' : 'minor' },
      geometry: { type: 'LineString', coordinates: coords },
    });
  }

  // Parallels every 15 degrees (-75 to 75)
  for (let lat = -75; lat <= 75; lat += 15) {
    const coords: LngLat[] = [];
    for (let lon = -180; lon <= 180; lon += 6) {
      coords.push([lon, lat]);
    }
    features.push({
      type: 'Feature',
      properties: { kind: lat === 0 ? 'major' : 'minor' },
      geometry: { type: 'LineString', coordinates: coords },
    });
  }

  // Tropics (±23.436°) as engraved celestial reference circles
  for (const tropic of [-23.436, 23.436]) {
    const coords: LngLat[] = [];
    for (let lon = -180; lon <= 180; lon += 6) {
      coords.push([lon, tropic]);
    }
    features.push({
      type: 'Feature',
      properties: { kind: 'major' },
      geometry: { type: 'LineString', coordinates: coords },
    });
  }

  return { type: 'FeatureCollection', features };
}

/**
 * Converts filtered PlanetaryLine[] into a GeoJSON FeatureCollection split cleanly
 * at the antimeridian (every segment becomes its own LineString feature).
 */
export function buildPlanetaryLinesGeoJSON(
  lines: PlanetaryLine[],
  visiblePlanets: ReadonlySet<Planet>,
  visibleAngles: ReadonlySet<Angle>,
  layerKind: 'primary' | 'partner' = 'primary',
  theme: AtlasTheme = 'nocturne',
): FeatureCollection<LineString, PlanetaryFeatureProps> {
  const features: Feature<LineString, PlanetaryFeatureProps>[] = [];
  const partnerColor = theme === 'parchment' ? '#6D5D4E' : '#C9CDD4';

  for (const line of lines) {
    if (!visiblePlanets.has(line.planet) || !visibleAngles.has(line.angle)) continue;
    const color =
      layerKind === 'partner' ? partnerColor : getThemePlanetColor(line.planet, theme);
    const widthScale = ANGLE_STYLES[line.angle].widthScale;

    for (const seg of line.segments) {
      if (seg.length < 2) continue;
      features.push({
        type: 'Feature',
        properties: {
          lineId: line.id,
          planet: line.planet,
          angle: line.angle,
          color,
          widthScale,
          isHorizon: line.angle === 'ASC' || line.angle === 'DSC',
          layerKind,
        },
        geometry: {
          type: 'LineString',
          coordinates: seg,
        },
      });
    }
  }

  return { type: 'FeatureCollection', features };
}

/**
 * Converts optional multi-traveler group overlay lines (2–4 travelers in Together mode).
 */
export function buildGroupLinesGeoJSON(
  groupLines: { id: string; label?: string; color?: string; lines: PlanetaryLine[] }[] | undefined,
  visiblePlanets: ReadonlySet<Planet>,
  visibleAngles: ReadonlySet<Angle>,
  theme: AtlasTheme = 'nocturne',
): FeatureCollection<LineString, PlanetaryFeatureProps> {
  if (!groupLines || groupLines.length === 0) {
    return { type: 'FeatureCollection', features: [] };
  }

  const fallbackPalette =
    theme === 'parchment'
      ? ['#6A5B4B', '#2D6B62', '#7B465A', '#4B5B82']
      : ['#C9CDD4', '#7FB2B8', '#D1A1B1', '#A6B8E0'];

  const features: Feature<LineString, PlanetaryFeatureProps>[] = [];
  groupLines.forEach((group, idx) => {
    const strokeColor = group.color || fallbackPalette[idx % fallbackPalette.length];
    for (const line of group.lines) {
      if (!visiblePlanets.has(line.planet) || !visibleAngles.has(line.angle)) continue;
      for (const seg of line.segments) {
        if (seg.length < 2) continue;
        features.push({
          type: 'Feature',
          properties: {
            lineId: `${group.id}:${line.id}`,
            planet: line.planet,
            angle: line.angle,
            color: strokeColor,
            widthScale: ANGLE_STYLES[line.angle].widthScale,
            isHorizon: line.angle === 'ASC' || line.angle === 'DSC',
            layerKind: 'group',
            groupId: group.id,
          },
          geometry: {
            type: 'LineString',
            coordinates: seg,
          },
        });
      }
    }
  });

  return { type: 'FeatureCollection', features };
}

/**
 * Builds both translucent longitude corridor polygons (for MC/IC ±Δ shifts) and
 * shifted echo polylines (for all shifted samples) to visualize birth-time sensitivity.
 */
export function buildSensitivityGeoJSON(
  sensitivity: TimeSensitivityResult | null | undefined,
  visiblePlanets: ReadonlySet<Planet>,
  visibleAngles: ReadonlySet<Angle>,
  theme: AtlasTheme = 'nocturne',
): {
  lines: FeatureCollection<LineString, PlanetaryFeatureProps>;
  ribbons: FeatureCollection<Polygon, { lineId: string; color: string }>;
} {
  const lineFeatures: Feature<LineString, PlanetaryFeatureProps>[] = [];
  const ribbonFeatures: Feature<Polygon, { lineId: string; color: string }>[] = [];

  if (!sensitivity || sensitivity.deltaMinutes === 0) {
    return {
      lines: { type: 'FeatureCollection', features: [] },
      ribbons: { type: 'FeatureCollection', features: [] },
    };
  }

  const shiftedSamples = sensitivity.samples.filter((s) => s.offsetMinutes !== 0);

  for (const sample of shiftedSamples) {
    for (const line of sample.lines) {
      if (!visiblePlanets.has(line.planet) || !visibleAngles.has(line.angle)) continue;
      const color = getThemePlanetColor(line.planet, theme);
      const widthScale = ANGLE_STYLES[line.angle].widthScale;

      for (const seg of line.segments) {
        if (seg.length < 2) continue;
        lineFeatures.push({
          type: 'Feature',
          properties: {
            lineId: line.id,
            planet: line.planet,
            angle: line.angle,
            color,
            widthScale,
            isHorizon: line.angle === 'ASC' || line.angle === 'DSC',
            layerKind: 'sensitivity',
            sampleLabel: sample.label,
          },
          geometry: {
            type: 'LineString',
            coordinates: seg,
          },
        });
      }
    }
  }

  if (typeof sensitivity.deltaMinutes === 'number' && sensitivity.deltaMinutes > 0) {
    const minusSample = sensitivity.samples.find((s) => (s.offsetMinutes ?? 0) < 0);
    const plusSample = sensitivity.samples.find((s) => (s.offsetMinutes ?? 0) > 0);
    if (minusSample && plusSample) {
      const plusById = new Map(plusSample.lines.map((l) => [l.id, l]));
      for (const lineA of minusSample.lines) {
        if (lineA.angle !== 'MC' && lineA.angle !== 'IC') continue;
        if (!visiblePlanets.has(lineA.planet) || !visibleAngles.has(lineA.angle)) continue;
        const lineB = plusById.get(lineA.id);
        if (!lineB || !lineA.segments[0]?.[0] || !lineB.segments[0]?.[0]) continue;

        const lonA = lineA.segments[0][0][0];
        const lonB = lineB.segments[0][0][0];
        if (Math.abs(lonA - lonB) < 60) {
          const minLon = Math.min(lonA, lonB);
          const maxLon = Math.max(lonA, lonB);
          ribbonFeatures.push({
            type: 'Feature',
            properties: {
              lineId: lineA.id,
              color: getThemePlanetColor(lineA.planet, theme),
            },
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [minLon, -72],
                  [maxLon, -72],
                  [maxLon, 72],
                  [minLon, 72],
                  [minLon, -72],
                ],
              ],
            },
          });
        }
      }
    }
  }

  return {
    lines: { type: 'FeatureCollection', features: lineFeatures },
    ribbons: { type: 'FeatureCollection', features: ribbonFeatures },
  };
}

/**
 * Generates an interpolated great-circle arc between two cities (split cleanly at ±180°)
 * for visual pairing in Compare mode.
 */
export function buildCompareArcGeoJSON(
  cityA: CityLocation | null | undefined,
  cityB: CityLocation | null | undefined,
): FeatureCollection<LineString, { kind: 'compare-arc' }> {
  if (!cityA || !cityB || cityA.id === cityB.id) {
    return { type: 'FeatureCollection', features: [] };
  }

  const segments = computeGreatCircleArc([cityA.lon, cityA.lat], [cityB.lon, cityB.lat], 56);
  return {
    type: 'FeatureCollection',
    features: segments
      .filter((coords) => coords.length >= 2)
      .map((coords) => ({
        type: 'Feature',
        properties: { kind: 'compare-arc' },
        geometry: { type: 'LineString', coordinates: coords },
      })),
  };
}

/**
 * Generates Great-Circle Journey Arcs for My Life Map (lived / visited / dream chapters).
 */
export function buildJourneyArcsGeoJSON(
  arcs: JourneyArc[] | undefined,
): FeatureCollection<LineString, { id: string; kind: 'lived' | 'visited' | 'dream'; label: string }> {
  if (!arcs || arcs.length === 0) {
    return { type: 'FeatureCollection', features: [] };
  }

  const features: Feature<
    LineString,
    { id: string; kind: 'lived' | 'visited' | 'dream'; label: string }
  >[] = [];

  for (const arc of arcs) {
    const segments = computeGreatCircleArc(
      [arc.from.lon, arc.from.lat],
      [arc.to.lon, arc.to.lat],
      48,
    );
    const kind = arc.kind ?? 'lived';
    for (const seg of segments) {
      if (seg.length < 2) continue;
      features.push({
        type: 'Feature',
        properties: {
          id: arc.id,
          kind,
          label: arc.label ?? '',
        },
        geometry: {
          type: 'LineString',
          coordinates: seg,
        },
      });
    }
  }

  return { type: 'FeatureCollection', features };
}

/**
 * Converts compact [lon, lat, intensity] tuples into a GeoJSON Point collection
 * for offline night-side golden city-light constellations.
 */
export function buildNightLightsGeoJSON(
  tuples: readonly [number, number, number][],
): FeatureCollection<Point, NightLightFeatureProps> {
  return {
    type: 'FeatureCollection',
    features: tuples.map(([lon, lat, intensity]) => ({
      type: 'Feature',
      properties: { intensity },
      geometry: {
        type: 'Point',
        coordinates: [lon, lat],
      },
    })),
  };
}

/**
 * Converts SolarTerminatorResult into GeoJSON layers: night shadow hemisphere,
 * golden dawn/dusk twilight ribbon, and subsolar Sun marker.
 */
export function buildSolarTerminatorGeoJSON(
  terminator: SolarTerminatorResult | null | undefined,
): {
  night: FeatureCollection<Polygon, { kind: 'night' }>;
  line: FeatureCollection<LineString, { kind: 'terminator' }>;
  subsolar: FeatureCollection<Point, { kind: 'subsolar'; lat: number; lon: number }>;
} {
  if (!terminator) {
    return {
      night: { type: 'FeatureCollection', features: [] },
      line: { type: 'FeatureCollection', features: [] },
      subsolar: { type: 'FeatureCollection', features: [] },
    };
  }

  const validRings = terminator.nightPolygon.filter((ring) => ring.length >= 4);
  const nightFeatures: Feature<Polygon, { kind: 'night' }>[] =
    validRings.length > 0
      ? [
          {
            type: 'Feature',
            properties: { kind: 'night' },
            geometry: {
              type: 'Polygon',
              coordinates: validRings,
            },
          },
        ]
      : [];

  const lineFeatures: Feature<LineString, { kind: 'terminator' }>[] = terminator.terminatorLine
    .filter((seg) => seg.length >= 2)
    .map((seg) => ({
      type: 'Feature',
      properties: { kind: 'terminator' },
      geometry: {
        type: 'LineString',
        coordinates: seg,
      },
    }));

  const subsolarFeatures: Feature<Point, { kind: 'subsolar'; lat: number; lon: number }>[] = [
    {
      type: 'Feature',
      properties: {
        kind: 'subsolar',
        lat: terminator.subsolarLat,
        lon: terminator.subsolarLon,
      },
      geometry: {
        type: 'Point',
        coordinates: [terminator.subsolarLon, terminator.subsolarLat],
      },
    },
  ];

  return {
    night: { type: 'FeatureCollection', features: nightFeatures },
    line: { type: 'FeatureCollection', features: lineFeatures },
    subsolar: { type: 'FeatureCollection', features: subsolarFeatures },
  };
}

/**
 * Builds Paran crossing diamond nodes + a highlighted latitude band encircling
 * the globe at the selected city's latitude.
 */
export function buildParansGeoJSON(
  parans: ParanCrossing[] | undefined,
  selectedCityLat: number | null,
  theme: AtlasTheme = 'nocturne',
): {
  points: FeatureCollection<Point, ParanFeatureProps>;
  latitudeBand: FeatureCollection<LineString, { kind: 'paran-lat' }>;
} {
  if (!parans || parans.length === 0) {
    return {
      points: { type: 'FeatureCollection', features: [] },
      latitudeBand: { type: 'FeatureCollection', features: [] },
    };
  }

  const toneColors =
    theme === 'parchment'
      ? {
          harmonious: '#9C6B14',
          dynamic: '#9C3526',
          nuanced: '#1E4D7B',
        }
      : {
          harmonious: '#E7C785',
          dynamic: '#D67D6E',
          nuanced: '#8CB9D9',
        };

  const points: Feature<Point, ParanFeatureProps>[] = parans.map((p) => {
    const isHighlighted =
      selectedCityLat !== null && Math.abs(p.lat - selectedCityLat) <= 1.5;
    return {
      type: 'Feature',
      properties: {
        id: p.id,
        planetA: p.planetA,
        angleA: p.angleA,
        planetB: p.planetB,
        angleB: p.angleB,
        lat: p.lat,
        lon: p.lon,
        tone: p.tone,
        color: toneColors[p.tone],
        isHighlighted,
        label: `${p.planetA} ${p.angleA} × ${p.planetB} ${p.angleB}`,
      },
      geometry: {
        type: 'Point',
        coordinates: [p.lon, p.lat],
      },
    };
  });

  const bandFeatures: Feature<LineString, { kind: 'paran-lat' }>[] = [];
  if (selectedCityLat !== null && Math.abs(selectedCityLat) < 84) {
    const coords: LngLat[] = [];
    for (let lon = -180; lon <= 180; lon += 4) {
      coords.push([lon, selectedCityLat]);
    }
    bandFeatures.push({
      type: 'Feature',
      properties: { kind: 'paran-lat' },
      geometry: {
        type: 'LineString',
        coordinates: coords,
      },
    });
  }

  return {
    points: { type: 'FeatureCollection', features: points },
    latitudeBand: { type: 'FeatureCollection', features: bandFeatures },
  };
}

/**
 * Converts Local Space azimuth geodesic rays into themed GeoJSON LineStrings.
 */
export function buildLocalSpaceGeoJSON(
  rays: LocalSpaceRay[] | undefined,
  visiblePlanets: ReadonlySet<Planet>,
  theme: AtlasTheme = 'nocturne',
): FeatureCollection<LineString, LocalSpaceFeatureProps> {
  if (!rays || rays.length === 0) {
    return { type: 'FeatureCollection', features: [] };
  }

  const features: Feature<LineString, LocalSpaceFeatureProps>[] = [];
  for (const ray of rays) {
    if (!visiblePlanets.has(ray.planet)) continue;
    const color = getThemePlanetColor(ray.planet, theme);
    for (const seg of ray.segments) {
      if (seg.length < 2) continue;
      features.push({
        type: 'Feature',
        properties: {
          planet: ray.planet,
          azimuthDeg: ray.azimuthDeg,
          color,
        },
        geometry: {
          type: 'LineString',
          coordinates: seg,
        },
      });
    }
  }

  return { type: 'FeatureCollection', features };
}

/**
 * Builds luminous silver-gold orbital threads for 2027 Live Sky Transits.
 */
export function buildTransitLinesGeoJSON(
  transitLines: PlanetaryLine[] | undefined,
  visibleAngles: ReadonlySet<Angle>,
  theme: AtlasTheme = 'nocturne',
): FeatureCollection<LineString, PlanetaryFeatureProps> {
  if (!transitLines || transitLines.length === 0) {
    return { type: 'FeatureCollection', features: [] };
  }

  const silverGold = theme === 'parchment' ? '#7B5A28' : '#E6D8B4';
  const features: Feature<LineString, PlanetaryFeatureProps>[] = [];

  for (const line of transitLines) {
    if (!visibleAngles.has(line.angle)) continue;
    for (const seg of line.segments) {
      if (seg.length < 2) continue;
      features.push({
        type: 'Feature',
        properties: {
          lineId: `transit-${line.id}`,
          planet: line.planet,
          angle: line.angle,
          color: silverGold,
          widthScale: 0.9,
          isHorizon: line.angle === 'ASC' || line.angle === 'DSC',
          layerKind: 'transit',
        },
        geometry: {
          type: 'LineString',
          coordinates: seg,
        },
      });
    }
  }

  return { type: 'FeatureCollection', features };
}

/**
 * Builds GeoJSON point markers for top cities, birthplace, selected city, compare cities,
 * Life Map pins, and ad-hoc globe click pins.
 */
export function buildCityMarkersGeoJSON(params: {
  topCities: { city: CityLocation; rank: number; score: number }[];
  birthplace: { name: string; country: string; lat: number; lon: number } | null;
  selectedCity: CityLocation | null;
  compareCityA?: CityLocation | null;
  compareCityB?: CityLocation | null;
  showCompare?: boolean;
  lifeMapPins?: LifeMapPin[];
  clickedPin?: { lat: number; lon: number; label?: string } | null;
}): FeatureCollection<Point, CityMarkerProps> {
  const features: Feature<Point, CityMarkerProps>[] = [];

  if (params.birthplace) {
    features.push({
      type: 'Feature',
      properties: {
        id: '__birthplace__',
        name: params.birthplace.name,
        country: params.birthplace.country,
        kind: 'birthplace',
        label: `Origin: ${params.birthplace.name}`,
      },
      geometry: {
        type: 'Point',
        coordinates: [params.birthplace.lon, params.birthplace.lat],
      },
    });
  }

  if (params.lifeMapPins) {
    for (const pin of params.lifeMapPins) {
      features.push({
        type: 'Feature',
        properties: {
          id: pin.id,
          name: pin.name,
          country: '',
          kind: pin.kind,
          label: pin.name,
        },
        geometry: {
          type: 'Point',
          coordinates: [pin.lon, pin.lat],
        },
      });
    }
  }

  const compareIds = new Set<string>();
  if (params.showCompare) {
    if (params.compareCityA) compareIds.add(params.compareCityA.id);
    if (params.compareCityB) compareIds.add(params.compareCityB.id);
  }

  for (const item of params.topCities) {
    if (compareIds.has(item.city.id)) continue;
    features.push({
      type: 'Feature',
      properties: {
        id: item.city.id,
        name: item.city.name,
        country: item.city.country,
        kind: 'top',
        rank: item.rank,
        score: item.score,
        label: `#${item.rank} ${item.city.name}`,
      },
      geometry: {
        type: 'Point',
        coordinates: [item.city.lon, item.city.lat],
      },
    });
  }

  if (params.showCompare) {
    if (params.compareCityA) {
      features.push({
        type: 'Feature',
        properties: {
          id: params.compareCityA.id,
          name: params.compareCityA.name,
          country: params.compareCityA.country,
          kind: 'compareA',
          label: `A: ${params.compareCityA.name}`,
        },
        geometry: {
          type: 'Point',
          coordinates: [params.compareCityA.lon, params.compareCityA.lat],
        },
      });
    }
    if (params.compareCityB) {
      features.push({
        type: 'Feature',
        properties: {
          id: params.compareCityB.id,
          name: params.compareCityB.name,
          country: params.compareCityB.country,
          kind: 'compareB',
          label: `B: ${params.compareCityB.name}`,
        },
        geometry: {
          type: 'Point',
          coordinates: [params.compareCityB.lon, params.compareCityB.lat],
        },
      });
    }
  }

  if (params.selectedCity && !compareIds.has(params.selectedCity.id)) {
    features.push({
      type: 'Feature',
      properties: {
        id: params.selectedCity.id,
        name: params.selectedCity.name,
        country: params.selectedCity.country,
        kind: 'selected',
        label: params.selectedCity.name,
      },
      geometry: {
        type: 'Point',
        coordinates: [params.selectedCity.lon, params.selectedCity.lat],
      },
    });
  }

  if (params.clickedPin) {
    features.push({
      type: 'Feature',
      properties: {
        id: '__clicked__',
        name: params.clickedPin.label ?? 'Selected Point',
        country: '',
        kind: 'clicked',
        label: params.clickedPin.label ?? formatCoordinate(params.clickedPin.lat, params.clickedPin.lon),
      },
      geometry: {
        type: 'Point',
        coordinates: [params.clickedPin.lon, params.clickedPin.lat],
      },
    });
  }

  return { type: 'FeatureCollection', features };
}

/**
 * Computes the cosine of the spherical angular distance (dot product of unit normals)
 * between a geographic point and the globe camera center.
 * > 0 means front hemisphere; > 0.14 gives clean horizon margin for labels.
 */
export function globeFrontDot(
  lonDeg: number,
  latDeg: number,
  centerLonDeg: number,
  centerLatDeg: number,
): number {
  const lat1 = latDeg * DEG2RAD;
  const lat2 = centerLatDeg * DEG2RAD;
  const dLon = (lonDeg - centerLonDeg) * DEG2RAD;
  return Math.sin(lat1) * Math.sin(lat2) + Math.cos(lat1) * Math.cos(lat2) * Math.cos(dLon);
}

/**
 * Returns whether a coordinate is cleanly visible on the front hemisphere of a 3D globe.
 */
export function isPointVisibleOnGlobe(
  lonDeg: number,
  latDeg: number,
  centerLonDeg: number,
  centerLatDeg: number,
  minCos = 0.08,
): boolean {
  return globeFrontDot(lonDeg, latDeg, centerLonDeg, centerLatDeg) > minCos;
}

/**
 * Exact orthographic 3D sphere projection for Canvas2D fallback rendering.
 */
export function projectOrthographic(
  lonDeg: number,
  latDeg: number,
  centerLonDeg: number,
  centerLatDeg: number,
  cx: number,
  cy: number,
  radius: number,
): { x: number; y: number; visible: boolean; dot: number } {
  const phi = latDeg * DEG2RAD;
  const phi0 = centerLatDeg * DEG2RAD;
  const dLam = (lonDeg - centerLonDeg) * DEG2RAD;

  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const cosPhi0 = Math.cos(phi0);
  const sinPhi0 = Math.sin(phi0);
  const cosDLam = Math.cos(dLam);

  const cosC = sinPhi0 * sinPhi + cosPhi0 * cosPhi * cosDLam;
  const x = cx + radius * cosPhi * Math.sin(dLam);
  const y = cy - radius * (cosPhi0 * sinPhi - sinPhi0 * cosPhi * cosDLam);

  return { x, y, visible: cosC >= -0.001, dot: cosC };
}

/**
 * Exact inverse orthographic 3D sphere projection for Canvas2D click/hover queries.
 */
export function unprojectOrthographic(
  px: number,
  py: number,
  centerLonDeg: number,
  centerLatDeg: number,
  cx: number,
  cy: number,
  radius: number,
): { lat: number; lon: number } | null {
  const nx = (px - cx) / radius;
  const ny = (cy - py) / radius;
  const rho = Math.hypot(nx, ny);
  if (rho > 1) return null;

  if (rho < 1e-6) {
    return { lat: centerLatDeg, lon: centerLonDeg };
  }

  const c = Math.asin(Math.min(1, rho));
  const sinC = Math.sin(c);
  const cosC = Math.cos(c);
  const phi0 = centerLatDeg * DEG2RAD;
  const sinPhi0 = Math.sin(phi0);
  const cosPhi0 = Math.cos(phi0);

  const phi = Math.asin(Math.max(-1, Math.min(1, cosC * sinPhi0 + (ny * sinC * cosPhi0) / rho)));
  const lam =
    centerLonDeg * DEG2RAD +
    Math.atan2(nx * sinC, rho * cosPhi0 * cosC - ny * sinPhi0 * sinC);

  let lon = lam * RAD2DEG;
  lon = ((((lon + 180) % 360) + 360) % 360) - 180;
  return {
    lat: Math.max(-89, Math.min(89, phi * RAD2DEG)),
    lon,
  };
}

/**
 * Formats coordinates in classical observatory notation, e.g. `39.56° N, 95.12° W`.
 */
export function formatCoordinate(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}° ${ns}, ${Math.abs(lon).toFixed(2)}° ${ew}`;
}

/**
 * Returns true if the user's OS/browser prefers reduced motion.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/**
 * Tests whether the current runtime can create a working WebGL context.
 */
export function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('experimental-webgl');
    if (!gl) return false;
    return true;
  } catch {
    return false;
  }
}
