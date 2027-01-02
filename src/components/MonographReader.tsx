import {EditionProfiles, type EditionProfilesProps} from './EditionProfiles';
import { useEffect, useId, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { useModalDialog } from '../lib/useModalDialog';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  Compass,
  Lock,
  LockOpen,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import {
  DIMENSIONS,
  ORB_MAX_KM,
  ZODIAC_SIGNS,
  computeChartSignature,
  computeRelocatedChart,
  computeRelocatedDiff,
  distanceToLineKm,
  findParansForLatitude,
  formatUtcOffset,
} from '../engine';
import type {
  Angle,
  BirthInput,
  BirthdayCityResult,
  CautionCityResult,
  CityLocation,
  CityScoreResult,
  CoupleCityScoreResult,
  ParanCrossing,
  PersonalTransitWindow,
  Planet,
  PlanetaryLine,
  SolarReturnResult,
  TimeSensitivityResult,
  TimezoneResolution,
  ZodiacSign,
} from '../engine';
import {
  ANGLE_STYLES,
  PARCHMENT_PLANET_COLORS,
  PLANET_COLORS,
  PLANET_GLYPHS,
  ZODIAC_GLYPHS,
  getCityAnswerSummary,
  getLineInterpretation,
  getParanNarrative,
  getRelocatedRisingShiftNarrative,
  getRelocatedSignNarrative,
} from '../data/interpretations';
import { RelocatedWheel } from './RelocatedWheel';
import { useBilling } from '../billing';
import { resolveMonographOffers, type BillingSnapshot } from '../lib/personalOffer';
import { emitPricingMicroscope, notifyCheckoutIntent } from '../lib/pricingMicroscope';
import { PricingExitSurvey } from './PricingExitSurvey';
import '../styles/monograph.css';

export interface MonographReaderProps {
  profiles?: EditionProfilesProps;
  open: boolean;
  onClose: () => void;
  initialChapter?: number;
  chartLabel: string;
  birthInput: BirthInput;
  timezone: TimezoneResolution;
  lines: PlanetaryLine[];
  scoredCities: CityScoreResult[];
  cautionCities: CautionCityResult[];
  parans: ParanCrossing[];
  personalTransits: PersonalTransitWindow[];
  sensitivityResult: TimeSensitivityResult | null;
  solarReturn: SolarReturnResult | null;
  birthdayCities: BirthdayCityResult[];
  coupleResults?: CoupleCityScoreResult[];
  partnerLabel?: string;
  isUnlocked: boolean;
  unlockedTier?: 'personal' | 'couples' | 'circle' | null;
  hasBirthdayAddon?: boolean;
  onRequestUnlock: (tier?: 'personal' | 'couples' | 'circle') => void;
  /** Optional snapshot override for deterministic testing; defaults to live useBilling(). */
  billingSnapshot?: BillingSnapshot;
  /** Optional shared ref for preserving originating page trigger across modal-to-modal handoffs. */
  returnFocusRef?: MutableRefObject<HTMLElement | null>;
}

/* ============================================================================
   Cached Dynamic GeoJSON Coastlines Loader (Zero Initial-Bundle Bloat)
   ============================================================================ */

interface WorldLandGeo {
  type: 'FeatureCollection';
  features: Array<{
    geometry: {
      type: 'Polygon' | 'MultiPolygon';
      coordinates: number[][][] | number[][][][];
    };
  }>;
}

let cachedWorldLand: WorldLandGeo | null = null;
let pendingWorldLand: Promise<WorldLandGeo | null> | null = null;

function loadWorldLandAsync(): Promise<WorldLandGeo | null> {
  if (cachedWorldLand) return Promise.resolve(cachedWorldLand);
  if (!pendingWorldLand) {
    pendingWorldLand = import('../data/worldLand.json')
      .then((mod) => {
        const geo = (mod.default ?? mod) as unknown as WorldLandGeo;
        cachedWorldLand = geo;
        return geo;
      })
      .catch(() => null);
  }
  return pendingWorldLand;
}

/* ============================================================================
   Astronomical & Editorial Format Helpers
   ============================================================================ */

const EARTH_RADIUS_KM = 6371.0088;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

const ASPECT_SYMBOLS: Record<PersonalTransitWindow['aspect'], string> = {
  conjunction: '☌',
  trine: '△',
  square: '□',
  opposition: '☍',
};

function shortestDeltaLon(centerLon: number, lon: number): number {
  let d = lon - centerLon;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

function formatPlanetLabel(planet: Planet): string {
  return PLANET_COLORS[planet]?.label ?? (planet === 'NorthNode' ? 'North Node' : planet);
}

function formatPlanetShort(planet: Planet): string {
  if (planet === 'NorthNode') return 'Node';
  return planet;
}

function formatCoordPair(lat: number, lon: number): string {
  const latStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`;
  const lonStr = `${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;
  return `${latStr}, ${lonStr}`;
}

function formatEclipticZodiac(eclipticLon: number): string {
  const norm = ((eclipticLon % 360) + 360) % 360;
  const idx = Math.floor(norm / 30) % 12;
  const sign: ZodiacSign = ZODIAC_SIGNS[idx];
  const degInSign = norm - idx * 30;
  const deg = Math.floor(degInSign);
  const mins = Math.round((degInSign - deg) * 60);
  const adjDeg = mins === 60 ? deg + 1 : deg;
  const adjMins = mins === 60 ? 0 : mins;
  return `${ZODIAC_GLYPHS[sign]} ${adjDeg}°${String(adjMins).padStart(2, '0')}' ${sign}`;
}

function formatHouseOrdinal(h: number): string {
  if (h === 1) return '1st';
  if (h === 2) return '2nd';
  if (h === 3) return '3rd';
  return `${h}th`;
}

export function formatLifestyleTags(
  city: CityLocation,
): Array<{ label: string; tone?: 'bronze' | 'stable' }> {
  const tags: Array<{ label: string; tone?: 'bronze' | 'stable' }> = [];
  if (city.walkableSafe) {
    tags.push({ label: 'Walkable & Safe', tone: 'stable' });
  }
  if (city.costTier) {
    const costLabel =
      city.costTier === 'value'
        ? '$ Value Cost'
        : city.costTier === 'moderate'
          ? '$$ Moderate Cost'
          : '$$$ Premium Cost';
    tags.push({ label: costLabel });
  }
  if (city.climateGroup) {
    const climateLabel =
      city.climateGroup === 'warm'
        ? 'Warm Climate'
        : city.climateGroup === 'four-seasons'
          ? 'Four Seasons'
          : 'Cool Climate';
    tags.push({ label: climateLabel });
  }
  if (city.terrain) {
    const terrainLabel =
      city.terrain === 'coastal'
        ? 'Coastal'
        : city.terrain === 'mountain'
          ? 'Mountain'
          : city.terrain === 'sanctuary'
            ? 'Sanctuary'
            : 'Metropolis';
    tags.push({ label: terrainLabel });
  }
  if (city.nomadFriendly) {
    tags.push({ label: 'Nomad Friendly', tone: 'bronze' });
  }
  return tags;
}

function getCrucibleStrategy(planet: Planet, angle: Angle): string {
  const key = `${planet}-${angle}`;
  switch (key) {
    case 'Saturn-MC':
      return 'Treat stays here as focused career apprenticeships with fixed milestones; protect one completely unscheduled rest day weekly before signing multi-year contracts.';
    case 'Saturn-IC':
      return 'Start with a 30–60 day furnished stay before committing to a long residential lease, and deliberately establish warm local community rituals during your first month.';
    case 'Saturn-ASC':
      return 'Pair ambitious schedules with light, low-stakes social habits; keep creative play on the calendar so discipline builds authority instead of chronic fatigue.';
    case 'Saturn-DSC':
      return 'Move slowly on shared leases and business partnerships here—clear written expectations early reward relationships built for the long haul.';
    case 'Pluto-MC':
      return 'Audit workplace politics and contract leverage carefully before relocating; favor independent authority or clean equity roles over opaque hierarchies.';
    case 'Pluto-IC':
      return 'Visit for deliberate reflection or transitional resets rather than expecting effortless comfort; keep trusted off-site anchors while shedding outgrown routines.';
    case 'Pluto-ASC':
      return 'Choose calm residential neighborhoods with genuine privacy so you can decompress from the intense social visibility this horizon attracts.';
    case 'Pluto-DSC':
      return 'Hold unhurried personal boundaries in early romance and collaborations; this longitude rewards total candor and punishes polite people-pleasing.';
    case 'Mars-MC':
      return 'Excellent for a 6-to-12-week creative or entrepreneurial sprint; schedule firm wind-down buffers so high ambition never spills into avoidable rivalry.';
    case 'Mars-IC':
      return 'Test neighborhood noise and bedroom stillness before signing a multi-year lease; anchor daily life with physical movement to discharge ambient domestic restlessness.';
    case 'Mars-ASC':
      return 'Channel heightened drive into solo projects, training, and decisive launches; pause twenty-four hours before sending high-heat replies.';
    case 'Mars-DSC':
      return 'Seek direct, fair-minded collaborators who appreciate honest debate—avoid open-ended ambiguity where unspoken tension can spark quickly.';
    default:
      return 'Approach this corridor with clear timelines, deliberate boundaries, and a short reconnaissance visit before committing to permanent relocation.';
  }
}

/* ============================================================================
   Bespoke Engraved SVG Icons & Astrolabe Crest
   ============================================================================ */

export function MonographAstrolabeCrest({ size = 88 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className="monograph-cover-crest"
    >
      <circle cx="60" cy="60" r="54" stroke="currentColor" strokeWidth="1.15" strokeOpacity="0.88" />
      <circle cx="60" cy="60" r="47" stroke="currentColor" strokeWidth="0.65" strokeOpacity="0.45" strokeDasharray="2 3.2" />
      <circle cx="60" cy="60" r="31" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.72" />
      <ellipse
        cx="60"
        cy="60"
        rx="53"
        ry="19"
        transform="rotate(-26 60 60)"
        stroke="currentColor"
        strokeWidth="0.95"
        strokeOpacity="0.68"
      />
      <ellipse
        cx="60"
        cy="60"
        rx="53"
        ry="19"
        transform="rotate(26 60 60)"
        stroke="currentColor"
        strokeWidth="0.7"
        strokeOpacity="0.38"
      />
      {/* Cardinal ticks & engraved horizon crosshairs */}
      <path
        d="M60 2V18M60 102V118M2 60H18M102 60H118"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      <path
        d="M19 19L27 27M93 93L101 101M101 19L93 27M27 93L19 101"
        stroke="currentColor"
        strokeWidth="0.75"
        strokeOpacity="0.55"
        strokeLinecap="round"
      />
      {/* Central 8-point observatory star */}
      <path
        d="M60 44L63.5 56.5L76 60L63.5 63.5L60 76L56.5 63.5L44 60L56.5 56.5Z"
        fill="currentColor"
        fillOpacity="0.9"
      />
      <circle cx="60" cy="60" r="3" fill="currentColor" />
    </svg>
  );
}

export function MonographPrinterIcon({ size = 15 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 9V3h12v6" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <rect x="6" y="14" width="12" height="7" rx="1" />
    </svg>
  );
}

/* ============================================================================
   Custom Inline Engraved SVG Regional Star-Map Plate (±14° lon/lat window)
   ============================================================================ */

export interface RegionalStarMapPlateProps {
  city: CityLocation;
  lines: PlanetaryLine[];
  parans?: ParanCrossing[];
  caption?: string;
  plateNumber?: string;
  windowDeg?: number;
  compact?: boolean;
}

function buildSphericalOrbRingPath(
  centerLat: number,
  centerLon: number,
  radiusKm: number,
  project: (lon: number, lat: number) => { x: number; y: number },
  samples = 72,
): string {
  const phi1 = centerLat * DEG2RAD;
  const lam1 = centerLon * DEG2RAD;
  const delta = radiusKm / EARTH_RADIUS_KM;
  const sinPhi1 = Math.sin(phi1);
  const cosPhi1 = Math.cos(phi1);
  const sinDelta = Math.sin(delta);
  const cosDelta = Math.cos(delta);

  const cmds: string[] = [];
  for (let i = 0; i <= samples; i++) {
    const theta = (i / samples) * Math.PI * 2;
    const sinPhi2 = Math.max(-1, Math.min(1, sinPhi1 * cosDelta + cosPhi1 * sinDelta * Math.cos(theta)));
    const phi2 = Math.asin(sinPhi2);
    const lam2 =
      lam1 +
      Math.atan2(
        Math.sin(theta) * sinDelta * cosPhi1,
        cosDelta - sinPhi1 * sinPhi2,
      );
    const pt = project(lam2 * RAD2DEG, phi2 * RAD2DEG);
    cmds.push(`${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`);
  }
  cmds.push('Z');
  return cmds.join(' ');
}

function angleSvgDash(angle: Angle): string | undefined {
  const dash = ANGLE_STYLES[angle]?.dashArray;
  if (!dash) return undefined;
  return dash.map((v) => (v * 1.45).toFixed(1)).join(' ');
}

export function RegionalStarMapPlate({
  city,
  lines,
  parans = [],
  caption,
  plateNumber = 'PLATE I',
  windowDeg = 14,
  compact = false,
}: RegionalStarMapPlateProps) {
  const clipId = useId().replace(/:/g, '');
  const [worldLand, setWorldLand] = useState<WorldLandGeo | null>(() => cachedWorldLand);

  useEffect(() => {
    if (worldLand) return;
    let active = true;
    loadWorldLandAsync().then((geo) => {
      if (active && geo) setWorldLand(geo);
    });
    return () => {
      active = false;
    };
  }, [worldLand]);

  const width = 680;
  const height = compact ? 370 : 446;
  const padL = 48;
  const padR = 22;
  const padT = 24;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const dLon = windowDeg;
  const dLat = compact ? Math.round(windowDeg * 0.78) : windowDeg;
  const centerLat = city.lat;
  const centerLon = city.lon;

  const mapGeometry = useMemo(() => {
    const project = (lon: number, lat: number) => {
      const dx = shortestDeltaLon(centerLon, lon);
      const dy = lat - centerLat;
      return {
        x: padL + ((dx + dLon) / (2 * dLon)) * plotW,
        y: padT + ((dLat - dy) / (2 * dLat)) * plotH,
      };
    };

    const centerPt = project(centerLon, centerLat);

    // 1. Graticule ticks every 5° (snapped to clean multiples of 5)
    const step = 5;
    const latLines: Array<{ val: number; y: number; label: string }> = [];
    const minLat = Math.max(-85, Math.ceil((centerLat - dLat) / step) * step);
    const maxLat = Math.min(85, Math.floor((centerLat + dLat) / step) * step);
    for (let lat = minLat; lat <= maxLat; lat += step) {
      const pt = project(centerLon, lat);
      const label = lat === 0 ? '0°' : `${Math.abs(lat)}°${lat > 0 ? 'N' : 'S'}`;
      latLines.push({ val: lat, y: pt.y, label });
    }

    const lonLines: Array<{ val: number; x: number; label: string }> = [];
    const startLonOffset = Math.ceil(-dLon / step) * step;
    const baseSnapLon = Math.round(centerLon / step) * step;
    const seenLon = new Set<number>();
    for (let offset = startLonOffset - step; offset <= dLon + step; offset += step) {
      let rawLon = baseSnapLon + offset;
      while (rawLon > 180) rawLon -= 360;
      while (rawLon <= -180) rawLon += 360;
      const dx = shortestDeltaLon(centerLon, rawLon);
      if (Math.abs(dx) > dLon - 0.3) continue;
      if (seenLon.has(rawLon)) continue;
      seenLon.add(rawLon);
      const pt = project(rawLon, centerLat);
      const label =
        rawLon === 0
          ? '0°'
          : rawLon === 180 || rawLon === -180
            ? '180°'
            : `${Math.abs(rawLon)}°${rawLon > 0 ? 'E' : 'W'}`;
      lonLines.push({ val: rawLon, x: pt.x, label });
    }

    // 2. Exact spherical 150 km and 350 km orb rings
    const ring150Path = buildSphericalOrbRingPath(centerLat, centerLon, 150, project);
    const ring350Path = buildSphericalOrbRingPath(centerLat, centerLon, ORB_MAX_KM, project);
    const north150Pt = project(centerLon, centerLat + 150 / 111.32);
    const north350Pt = project(centerLon, centerLat + ORB_MAX_KM / 111.32);

    // 3. Engraved coastlines inside bounding window
    const landPaths: string[] = [];
    if (worldLand) {
      const marginLon = dLon + 16;
      const marginLat = dLat + 12;

      const processRing = (ring: number[][]) => {
        let touches = false;
        for (let i = 0; i < ring.length; i++) {
          const [lon, lat] = ring[i];
          if (
            Math.abs(lat - centerLat) <= marginLat &&
            Math.abs(shortestDeltaLon(centerLon, lon)) <= marginLon
          ) {
            touches = true;
            break;
          }
        }
        if (!touches || ring.length < 3) return;

        let d = '';
        let prevX = 0;
        let hasPrev = false;
        for (let i = 0; i < ring.length; i++) {
          const [lon, lat] = ring[i];
          const pt = project(lon, lat);
          if (!hasPrev || Math.abs(pt.x - prevX) > plotW * 0.72) {
            d += `M${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
          } else {
            d += `L${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
          }
          prevX = pt.x;
          hasPrev = true;
        }
        if (d) landPaths.push(`${d}Z`);
      };

      for (const feat of worldLand.features) {
        const geom = feat.geometry;
        if (!geom) continue;
        if (geom.type === 'Polygon') {
          const rings = geom.coordinates as number[][][];
          for (const ring of rings) processRing(ring);
        } else if (geom.type === 'MultiPolygon') {
          const polys = geom.coordinates as number[][][][];
          for (const poly of polys) {
            for (const ring of poly) processRing(ring);
          }
        }
      }
    }

    // 4. Real Planetary Line Trajectories clipped to regional ±14° window
    interface RenderedLine {
      id: string;
      planet: Planet;
      angle: Angle;
      color: string;
      dash?: string;
      distKm: number;
      inOrb: boolean;
      tightOrb: boolean;
      paths: string[];
      labelAnchor: { x: number; y: number } | null;
    }

    const renderedLines: RenderedLine[] = [];

    for (const line of lines) {
      const distKm = distanceToLineKm(centerLat, centerLon, line);
      const paths: string[] = [];
      let bestLabelPt: { x: number; y: number; score: number } | null = null;

      for (const seg of line.segments) {
        let currentCmd = '';
        let prevLon: number | null = null;
        let prevInPad = false;

        for (let i = 0; i < seg.length; i++) {
          const [lon, lat] = seg[i];
          const dxDeg = shortestDeltaLon(centerLon, lon);
          const dyDeg = lat - centerLat;
          const inPad = Math.abs(dxDeg) <= dLon + 4 && Math.abs(dyDeg) <= dLat + 4;
          const pt = project(lon, lat);

          const jumped = prevLon !== null && Math.abs(shortestDeltaLon(prevLon, lon)) > 18;

          if (inPad || prevInPad) {
            if (!currentCmd || jumped) {
              if (currentCmd) paths.push(currentCmd);
              currentCmd = `M${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
            } else {
              currentCmd += `L${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
            }

            // Pick a clean interior point for the trajectory label away from margins & city star
            const insideBox =
              pt.x >= padL + 58 &&
              pt.x <= padL + plotW - 58 &&
              pt.y >= padT + 26 &&
              pt.y <= padT + plotH - 36;
            if (insideBox) {
              const distFromCenter = Math.hypot(pt.x - centerPt.x, pt.y - centerPt.y);
              if (distFromCenter >= 46) {
                const idealDist = 115;
                const score = -Math.abs(distFromCenter - idealDist) - Math.abs(pt.y - (padT + plotH * 0.46)) * 0.15;
                if (!bestLabelPt || score > bestLabelPt.score) {
                  bestLabelPt = { x: pt.x, y: pt.y, score };
                }
              }
            }
          } else if (currentCmd) {
            paths.push(currentCmd);
            currentCmd = '';
          }

          prevLon = lon;
          prevInPad = inPad;
        }
        if (currentCmd) paths.push(currentCmd);
      }

      if (paths.length === 0) continue;

      renderedLines.push({
        id: line.id,
        planet: line.planet,
        angle: line.angle,
        color: PARCHMENT_PLANET_COLORS[line.planet] ?? '#7d5824',
        dash: angleSvgDash(line.angle),
        distKm,
        inOrb: distKm <= ORB_MAX_KM,
        tightOrb: distKm <= 150,
        paths,
        labelAnchor: bestLabelPt ? { x: bestLabelPt.x, y: bestLabelPt.y } : null,
      });
    }

    // Sort background lines first, closest active lines on top
    renderedLines.sort((a, b) => b.distKm - a.distKm);

    // Non-overlapping label placement for up to 6 closest visible trajectories
    const labelCandidates = [...renderedLines]
      .filter((l) => l.distKm <= 540 && l.labelAnchor !== null)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 6);

    const placedLabels: Array<{
      id: string;
      x: number;
      y: number;
      width: number;
      text: string;
      color: string;
      inOrb: boolean;
    }> = [];

    for (const cand of labelCandidates) {
      if (!cand.labelAnchor) continue;
      const glyph = PLANET_GLYPHS[cand.planet] ?? '•';
      const text = cand.inOrb
        ? `${glyph} ${formatPlanetShort(cand.planet)} ${cand.angle} · ${Math.round(cand.distKm)}km`
        : `${glyph} ${formatPlanetShort(cand.planet)} ${cand.angle}`;
      const pillW = Math.max(66, text.length * 5.7 + 14);
      let x = Math.max(padL + pillW / 2 + 6, Math.min(padL + plotW - pillW / 2 - 6, cand.labelAnchor.x));
      let y = Math.max(padT + 18, Math.min(padT + plotH - 22, cand.labelAnchor.y));

      // Push vertically away from previously placed labels and city cartouche
      for (let attempt = 0; attempt < 6; attempt++) {
        const collidesCity =
          Math.abs(x - centerPt.x) < 76 && Math.abs(y - (centerPt.y + 18)) < 26;
        const collidesLabel = placedLabels.some(
          (p) => Math.abs(x - p.x) < (pillW + p.width) * 0.48 && Math.abs(y - p.y) < 20,
        );
        if (!collidesCity && !collidesLabel) break;
        y += attempt % 2 === 0 ? -22 : 24 * Math.ceil((attempt + 1) / 2);
        y = Math.max(padT + 18, Math.min(padT + plotH - 22, y));
      }

      placedLabels.push({
        id: cand.id,
        x,
        y,
        width: pillW,
        text,
        color: cand.color,
        inOrb: cand.inOrb,
      });
    }

    // 5. Parans inside window
    const visibleParans = parans
      .filter(
        (p) =>
          Math.abs(p.lat - centerLat) <= dLat - 0.8 &&
          Math.abs(shortestDeltaLon(centerLon, p.lon)) <= dLon - 0.8,
      )
      .slice(0, 12)
      .map((p) => ({
        id: p.id,
        ...project(p.lon, p.lat),
        label: `${PLANET_GLYPHS[p.planetA]}×${PLANET_GLYPHS[p.planetB]}`,
      }));

    return {
      centerPt,
      latLines,
      lonLines,
      ring150Path,
      ring350Path,
      north150Pt,
      north350Pt,
      landPaths,
      renderedLines,
      placedLabels,
      visibleParans,
    };
  }, [centerLat, centerLon, dLat, dLon, lines, parans, plotH, plotW, worldLand]);

  const activeLineCount = mapGeometry.renderedLines.filter((l) => l.inOrb).length;

  return (
    <figure className="monograph-map-plate">
      <div className="monograph-map-plate__frame">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="monograph-map-plate__svg"
          role="img"
          aria-label={`Engraved regional astrocartography plate centered on ${city.name}, ${city.country} showing planetary trajectories and 150 km / 350 km orb rings`}
        >
          <defs>
            <clipPath id={`mg-clip-${clipId}`}>
              <rect x={padL} y={padT} width={plotW} height={plotH} />
            </clipPath>
            <radialGradient id={`mg-ocean-${clipId}`} cx="50%" cy="50%" r="65%">
              <stop offset="0%" stopColor="#FCF8F0" />
              <stop offset="100%" stopColor="#F2E9D9" />
            </radialGradient>
          </defs>

          {/* Archival Parchment Margin */}
          <rect x="0" y="0" width={width} height={height} fill="#F7F0E3" />
          {/* Inner Cartographic Sea Bed */}
          <rect
            x={padL}
            y={padT}
            width={plotW}
            height={plotH}
            fill={`url(#mg-ocean-${clipId})`}
          />

          {/* Clipped Cartographic Interior */}
          <g clipPath={`url(#mg-clip-${clipId})`}>
            {/* Subtle Engraved Landmasses */}
            {mapGeometry.landPaths.map((d, idx) => (
              <path
                key={idx}
                d={d}
                fill="#EAE0CC"
                stroke="#B69D76"
                strokeWidth="0.7"
                strokeLinejoin="round"
              />
            ))}

            {/* Meridian & Parallel Graticule */}
            {mapGeometry.latLines.map((gl) => (
              <line
                key={`lat-${gl.val}`}
                x1={padL}
                y1={gl.y}
                x2={padL + plotW}
                y2={gl.y}
                stroke="#A58A60"
                strokeWidth="0.5"
                strokeOpacity="0.28"
                strokeDasharray="2 3"
              />
            ))}
            {mapGeometry.lonLines.map((gl) => (
              <line
                key={`lon-${gl.val}`}
                x1={gl.x}
                y1={padT}
                x2={gl.x}
                y2={padT + plotH}
                stroke="#A58A60"
                strokeWidth="0.5"
                strokeOpacity="0.28"
                strokeDasharray="2 3"
              />
            ))}

            {/* Concentric 350 km & 150 km Geodesic Orb Rings */}
            <path
              d={mapGeometry.ring350Path}
              fill="rgba(166, 124, 59, 0.045)"
              stroke="#8A6327"
              strokeWidth="0.9"
              strokeOpacity="0.55"
              strokeDasharray="2.5 3.5"
            />
            <path
              d={mapGeometry.ring150Path}
              fill="rgba(166, 124, 59, 0.085)"
              stroke="#7D5824"
              strokeWidth="1.05"
              strokeOpacity="0.78"
              strokeDasharray="4.5 3"
            />

            {/* Orb Ring Distance Annotations */}
            <text
              x={mapGeometry.north150Pt.x}
              y={Math.max(padT + 14, mapGeometry.north150Pt.y - 4)}
              textAnchor="middle"
              fontSize="7.8"
              fill="#7D5824"
              style={{ fontFamily: 'var(--font-mono, "Azeret Mono", monospace)' }}
            >
              150 km
            </text>
            <text
              x={mapGeometry.north350Pt.x}
              y={Math.max(padT + 14, mapGeometry.north350Pt.y - 4)}
              textAnchor="middle"
              fontSize="7.8"
              fill="#8C6E42"
              style={{ fontFamily: 'var(--font-mono, "Azeret Mono", monospace)' }}
            >
              350 km orb
            </text>

            {/* Real Planetary Line Trajectory Curves */}
            {mapGeometry.renderedLines.map((line) => (
              <g key={line.id}>
                {line.paths.map((d, pIdx) => (
                  <path
                    key={`${line.id}-${pIdx}`}
                    d={d}
                    fill="none"
                    stroke={line.color}
                    strokeWidth={line.tightOrb ? 2.15 : line.inOrb ? 1.65 : 0.85}
                    strokeOpacity={line.tightOrb ? 0.95 : line.inOrb ? 0.82 : 0.24}
                    strokeDasharray={line.dash}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
              </g>
            ))}

            {/* Paran Crossings inside Regional Window */}
            {mapGeometry.visibleParans.map((p) => (
              <g key={p.id} transform={`translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)})`}>
                <rect
                  x="-3"
                  y="-3"
                  width="6"
                  height="6"
                  transform="rotate(45)"
                  fill="#FAF6EE"
                  stroke="#7D5824"
                  strokeWidth="0.95"
                />
              </g>
            ))}

            {/* Planetary Trajectory Labels */}
            {mapGeometry.placedLabels.map((lbl) => (
              <g key={lbl.id} transform={`translate(${lbl.x.toFixed(1)}, ${lbl.y.toFixed(1)})`}>
                <rect
                  x={-lbl.width / 2}
                  y={-9}
                  width={lbl.width}
                  height={18}
                  rx={9}
                  fill="#FDF9F1"
                  fillOpacity="0.94"
                  stroke={lbl.color}
                  strokeWidth={lbl.inOrb ? 0.95 : 0.65}
                  strokeOpacity={lbl.inOrb ? 0.85 : 0.5}
                />
                <text
                  x="0"
                  y="0.5"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="8.3"
                  fontWeight={lbl.inOrb ? 600 : 500}
                  fill={lbl.color}
                  style={{ fontFamily: 'var(--font-mono, "Azeret Mono", monospace)' }}
                >
                  {lbl.text}
                </text>
              </g>
            ))}

            {/* City Star Reticle & Engraved Name Cartouche */}
            <g
              transform={`translate(${mapGeometry.centerPt.x.toFixed(1)}, ${mapGeometry.centerPt.y.toFixed(1)})`}
            >
              <circle
                cx="0"
                cy="0"
                r="11"
                fill="none"
                stroke="#7D5824"
                strokeWidth="0.85"
                strokeOpacity="0.65"
              />
              <path
                d="M-16 0H-6M6 0H16M0 -16V-6M0 6V16"
                stroke="#7D5824"
                strokeWidth="0.9"
                strokeOpacity="0.72"
              />
              <path
                d="M0 -6.5L1.8 -1.8L6.5 0L1.8 1.8L0 6.5L-1.8 1.8L-6.5 0L-1.8 -1.8Z"
                fill="#7D5824"
              />
              <g transform="translate(0, 22)">
                <rect
                  x={-Math.max(60, city.name.length * 4.5 + 22)}
                  y="-10"
                  width={Math.max(120, city.name.length * 9 + 44)}
                  height="20"
                  rx="2"
                  fill="#19140F"
                  fillOpacity="0.92"
                  stroke="#CFA65B"
                  strokeWidth="0.75"
                />
                <text
                  x="0"
                  y="0.5"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="8.6"
                  fontWeight="600"
                  letterSpacing="0.11em"
                  fill="#F7EFE0"
                  style={{ fontFamily: 'var(--font-mono, "Azeret Mono", monospace)' }}
                >
                  {city.name.toUpperCase()}
                </text>
              </g>
            </g>
          </g>

          {/* Double-Ruled Cartographic Frame */}
          <rect
            x={padL}
            y={padT}
            width={plotW}
            height={plotH}
            fill="none"
            stroke="#7D5824"
            strokeWidth="1.15"
          />
          <rect
            x={padL - 3}
            y={padT - 3}
            width={plotW + 6}
            height={plotH + 6}
            fill="none"
            stroke="#7D5824"
            strokeWidth="0.5"
            strokeOpacity="0.45"
          />

          {/* Top Plate Registration Header */}
          <text
            x={padL}
            y={14}
            fontSize="8"
            letterSpacing="0.14em"
            fill="#7D5824"
            style={{ fontFamily: 'var(--font-mono, "Azeret Mono", monospace)' }}
          >
            {plateNumber} · REGIONAL HORIZON (±{dLon}° LON / ±{dLat}° LAT)
          </text>
          <text
            x={padL + plotW}
            y={14}
            textAnchor="end"
            fontSize="8"
            fill="#625444"
            style={{ fontFamily: 'var(--font-mono, "Azeret Mono", monospace)' }}
          >
            {formatCoordPair(city.lat, city.lon)}
          </text>

          {/* Latitude Axis Labels (Left) */}
          {mapGeometry.latLines.map((gl) => (
            <text
              key={`lbl-lat-${gl.val}`}
              x={padL - 8}
              y={gl.y}
              textAnchor="end"
              dominantBaseline="central"
              fontSize="7.8"
              fill="#625444"
              style={{ fontFamily: 'var(--font-mono, "Azeret Mono", monospace)' }}
            >
              {gl.label}
            </text>
          ))}

          {/* Longitude Axis Labels (Bottom) */}
          {mapGeometry.lonLines.map((gl) => (
            <text
              key={`lbl-lon-${gl.val}`}
              x={gl.x}
              y={padT + plotH + 16}
              textAnchor="middle"
              fontSize="7.8"
              fill="#625444"
              style={{ fontFamily: 'var(--font-mono, "Azeret Mono", monospace)' }}
            >
              {gl.label}
            </text>
          ))}
        </svg>
      </div>

      <figcaption className="monograph-map-plate__caption">
        <span>
          {caption ??
            `Engraved regional star-map plate centered on ${city.name}, ${city.country} (${activeLineCount} ${activeLineCount === 1 ? 'trajectory' : 'trajectories'} active within ${ORB_MAX_KM} km).`}
        </span>
        <span className="monograph-map-plate__legend">
          MC solid · IC dotted · ASC dashed · DSC dash-dot · ◇ paran
        </span>
      </figcaption>
    </figure>
  );
}

/* ============================================================================
   Main MonographReader Component (30-Page Interactive & Print-PDF Volume)
   ============================================================================ */

const CHAPTER_NAV = [
  { id: 0, numeral: '0', label: 'Cover', free: true },
  { id: 1, numeral: 'I', label: 'Lead Sanctuary', free: true },
  { id: 2, numeral: 'II', label: 'Top 20', free: false },
  { id: 3, numeral: 'III', label: 'Crucibles', free: false },
  { id: 4, numeral: 'IV', label: '2026–27', free: false },
  { id: 5, numeral: 'V', label: '±15m Audit', free: false },
  { id: 6, numeral: 'VI', label: 'Birthday', free: false },
  { id: 7, numeral: 'VII', label: 'Horizons', free: false },
] as const;

export function MonographReader({
  open,
  onClose,
  initialChapter,
  chartLabel,
  birthInput,
  timezone,
  lines,
  scoredCities,
  cautionCities,
  parans,
  personalTransits,
  sensitivityResult,
  solarReturn,
  birthdayCities,
  coupleResults,
  partnerLabel,
  profiles,
  isUnlocked,
  unlockedTier = null,
  hasBirthdayAddon = false,
  onRequestUnlock,
  billingSnapshot,
  returnFocusRef,
}: MonographReaderProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const skipFocusRestoreRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sampleTrackedRef = useRef(false);
  const veilViewedRef = useRef(false);
  const liveBilling = useBilling();
  const activeBilling = billingSnapshot ?? liveBilling;

  useModalDialog({
    open,
    dialogRef,
    initialFocusRef: closeBtnRef,
    onClose,
    skipFocusRestoreRef,
    returnFocusRef,
  });

  // Scroll to requested chapter upon opening
  useEffect(() => {
    if (!open) return;
    const targetId =
      typeof initialChapter === 'number'
        ? initialChapter > 1 && !isUnlocked
          ? 'monograph-lock-veil'
          : `monograph-ch-${initialChapter}`
        : null;
    if (!targetId) {
      scrollRef.current?.scrollTo({ top: 0 });
      return;
    }
    const timer = window.setTimeout(() => {
      const el = document.getElementById(targetId);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open, initialChapter, isUnlocked]);

  const scrollToChapter = (chapterNum: number) => {
    const targetId =
      chapterNum > 1 && !isUnlocked ? 'monograph-lock-veil' : `monograph-ch-${chapterNum}`;
    const el = document.getElementById(targetId);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Core derived editorial data (memoized cleanly)
  const signature = useMemo(
    () => computeChartSignature(lines, scoredCities, parans),
    [lines, scoredCities, parans],
  );

  const top20 = useMemo(() => scoredCities.slice(0, 20), [scoredCities]);
  const leadCity = top20[0] ?? null;

  const leadDiff = useMemo(() => {
    if (!leadCity) return null;
    return computeRelocatedDiff(birthInput, leadCity.city.lat, leadCity.city.lon);
  }, [birthInput, leadCity]);

  const leadShiftNarrative = useMemo(() => {
    if (!leadCity || !leadDiff) return null;
    return getRelocatedRisingShiftNarrative(
      leadDiff.natalChart.ascSign,
      leadDiff.relocatedChart.ascSign,
      leadCity.city.name,
    );
  }, [leadCity, leadDiff]);

  const leadParans = useMemo(() => {
    if (!leadCity) return [];
    return findParansForLatitude(leadCity.city.lat, parans, 1.25).slice(0, 4);
  }, [leadCity, parans]);

  // Relocated Rising sign lookup for all Top 20 cities (only computed when unlocked)
  const top20RisingById = useMemo(() => {
    const map = new Map<string, ZodiacSign>();
    if (!isUnlocked) return map;
    for (const entry of top20) {
      const rel = computeRelocatedChart(timezone.utcDate, entry.city.lat, entry.city.lon);
      map.set(entry.city.id, rel.ascSign);
    }
    return map;
  }, [isUnlocked, top20, timezone.utcDate]);

  // Stability rows aligned to Top 20 cities
  const stabilityRows = useMemo(() => {
    if (!sensitivityResult) return [];
    const byId = new Map(sensitivityResult.cities.map((c) => [c.city.id, c]));
    const matched = top20
      .map((entry) => byId.get(entry.city.id))
      .filter((r): r is NonNullable<typeof r> => Boolean(r));
    if (matched.length >= 10) return matched;
    return sensitivityResult.cities.slice(0, 20);
  }, [sensitivityResult, top20]);

  const top10Caution = useMemo(() => cautionCities.slice(0, 10), [cautionCities]);
  const top5Birthday = useMemo(() => birthdayCities.slice(0, 5), [birthdayCities]);
  const top20Couples = useMemo(() => (coupleResults ?? []).slice(0, 20), [coupleResults]);

  const offers = useMemo(
    () =>
      resolveMonographOffers({
        billing: activeBilling,
        isUnlocked,
      }),
    [activeBilling, isUnlocked],
  );

  const showPersonalCta =
    !isUnlocked && offers.personal.purchasable && Boolean(offers.personal.priceDisplay);
  const showCouplesCta =
    !isUnlocked &&
    top20Couples.length > 0 &&
    offers.couples.purchasable &&
    Boolean(offers.couples.priceDisplay);
  const hasPurchasableVeilOffer = showPersonalCta || showCouplesCta;

  useEffect(() => {
    if (!open) {
      sampleTrackedRef.current = false;
      veilViewedRef.current = false;
      return;
    }
    if (!isUnlocked && !sampleTrackedRef.current) {
      sampleTrackedRef.current = true;
      emitPricingMicroscope('sample_open', {
        surface: 'monograph_veil',
        source: 'monograph_veil',
      });
    }
  }, [open, isUnlocked]);

  useEffect(() => {
    if (!open || isUnlocked || !hasPurchasableVeilOffer || veilViewedRef.current) return;
    const veilEl = document.getElementById('monograph-lock-veil');
    if (!veilEl || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (veilViewedRef.current) return;
        if (entries.some((entry) => entry.isIntersecting)) {
          veilViewedRef.current = true;
          emitPricingMicroscope('pricing_view', {
            sku: showPersonalCta ? 'personal' : 'couples',
            surface: 'monograph_veil',
            source: 'monograph_veil',
          });
          observer.disconnect();
        }
      },
      { root: scrollRef.current, threshold: 0.25 },
    );
    observer.observe(veilEl);
    return () => observer.disconnect();
  }, [open, isUnlocked, hasPurchasableVeilOffer, showPersonalCta]);

  const handleRequestVerifiedUnlock = (tier: 'personal' | 'couples') => {
    if (tier === 'personal' && !showPersonalCta) return;
    if (tier === 'couples' && !showCouplesCta) return;
    notifyCheckoutIntent();
    emitPricingMicroscope('checkout_click', {
      sku: tier,
      surface: 'monograph_veil',
      source: 'monograph_veil',
    });
    skipFocusRestoreRef.current = true;
    if (returnFocusRef) {
      returnFocusRef.current = null;
    }
    onRequestUnlock(tier);
  };

  const editionBadge = useMemo(() => {
    if (!isUnlocked) return 'Chapter I Free Preview';
    if (unlockedTier === 'circle') return 'Inner Circle Edition';
    if (unlockedTier === 'couples' || top20Couples.length > 0) return 'Couples & Shared Horizons';
    return 'Complete Personal Edition';
  }, [isUnlocked, unlockedTier, top20Couples.length]);

  if (!open) return null;

  const hasBirthCoords =
    typeof birthInput.lat === 'number' &&
    typeof birthInput.lon === 'number' &&
    Number.isFinite(birthInput.lat) &&
    Number.isFinite(birthInput.lon);

  const birthPlaceLabel = [birthInput.city, birthInput.country].filter(Boolean).join(', ') || 'Recorded Birth Coordinates';
  const cleanUtc = timezone.utcIso.replace('.000Z', 'Z');
  const leadSummary = leadCity ? getCityAnswerSummary(leadCity) : null;
  const leadLifestyle = leadCity ? formatLifestyleTags(leadCity.city) : [];

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="monograph-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Celestial Monograph for ${chartLabel}`}
    >
      {/* Sleek Top Reader Bar (Hidden in @media print) */}
      <header className="monograph-toolbar">
        <div className="monograph-toolbar__left">
          <Compass size={17} style={{ color: '#e0be78', flexShrink: 0 }} aria-hidden="true" />
          <div className="monograph-toolbar__title-wrap">
            <span className="monograph-toolbar__title">
              {chartLabel} · Celestial Monograph
            </span>
            <span className="monograph-edition-stamp">
              {isUnlocked ? <LockOpen size={11} aria-hidden="true" /> : <Sparkles size={11} aria-hidden="true" />}
              {editionBadge}
            </span>
          </div>
        </div>

        <div className="monograph-toolbar__actions">
          {showPersonalCta && (
            <button
              type="button"
              className="monograph-btn monograph-btn--gold monograph-toolbar__cta"
              onClick={() => handleRequestVerifiedUnlock('personal')}
            >
              Commission Full Edition — {offers.personal.priceDisplay}
            </button>
          )}
          <button
            type="button"
            className={`monograph-btn monograph-toolbar__print ${isUnlocked ? 'monograph-btn--gold' : 'monograph-btn--ghost'}`}
            onClick={() => window.print()}
          >
            <MonographPrinterIcon size={15} />
            Print / Save as PDF
          </button>
        </div>

        <button
          ref={closeBtnRef}
          type="button"
          className="monograph-btn monograph-btn--ghost monograph-toolbar__close"
          onClick={onClose}
          aria-label="Close monograph reader"
        >
          <X size={15} aria-hidden="true" />
          Close
        </button>
      </header>

      {profiles && <EditionProfiles {...profiles} />}
      {/* Chapter Jump Bar (Hidden in @media print) */}
      <nav className="monograph-toc" aria-label="Monograph table of contents">
        {CHAPTER_NAV.map((ch) => {
          const locked = !isUnlocked && !ch.free;
          return (
            <button
              key={ch.id}
              type="button"
              className={`monograph-toc__link ${locked ? 'monograph-toc__link--locked' : ''}`}
              onClick={() => scrollToChapter(ch.id)}
            >
              <span className="monograph-toc__num">{ch.numeral}</span>
              <span>{ch.label}</span>
              {locked && <Lock size={10} aria-hidden="true" />}
            </button>
          );
        })}
      </nav>

      {/* Main Scrollable Book Spreads */}
      <div ref={scrollRef} className="monograph-scroll">
        <article className="monograph-book">
          {/* ==============================================================
              PLATE 0 — HEIRLOOM COVER
              ============================================================== */}
          <section id="monograph-ch-0" className="monograph-cover-plate" aria-label="Monograph cover plate">
            <div className="monograph-cover-frame">
              <div className="monograph-cover-frame-inner">
                <div className="monograph-cover-kicker">
                  MAPYOURSTARS ARCHIVAL MONOGRAPH · {editionBadge}
                </div>

                <MonographAstrolabeCrest size={92} />

                <p className="monograph-cover-inscription">
                  A Celestial Monograph Prepared for
                </p>
                <h1 className="monograph-cover-title">{chartLabel}</h1>
                <p className="monograph-cover-subtitle">
                  An illustrated locational astronomy dossier tracing {lines.length} planetary
                  horizons, latitude crossings, relocated rising shifts, crucible zones, and
                  personal timing across Earth.
                </p>

                <div className="monograph-cover-rule" aria-hidden="true" />

                <div className="monograph-cover-meta">
                  <div>
                    <div className="monograph-cover-meta-label">Local Birth Record</div>
                    <div className="monograph-cover-meta-val">
                      {birthInput.birthDate} · {birthInput.birthTime}
                    </div>
                  </div>
                  <div>
                    <div className="monograph-cover-meta-label">Birthplace</div>
                    <div className="monograph-cover-meta-val">{birthPlaceLabel}</div>
                  </div>
                  <div>
                    <div className="monograph-cover-meta-label">Resolved UTC Instant</div>
                    <div className="monograph-cover-meta-val">{cleanUtc}</div>
                  </div>
                  <div>
                    <div className="monograph-cover-meta-label">Coordinates &amp; Offset</div>
                    <div className="monograph-cover-meta-val">
                      {hasBirthCoords
                        ? formatCoordPair(birthInput.lat!, birthInput.lon!)
                        : birthInput.tz}{' '}
                      ({formatUtcOffset(timezone.offsetMinutes)})
                    </div>
                  </div>
                </div>

                <div className="monograph-cover-serial">
                  <span>VSOP87</span>
                  <span>·</span>
                  <span>48 PLANETARY LINES</span>
                  <span>·</span>
                  <span>TROPICAL</span>
                  <span>·</span>
                  <span>WHOLE SIGN</span>
                </div>
              </div>
            </div>
          </section>

          {/* ==============================================================
              CHAPTER I — COSMIC SIGNATURE & #1 LEAD SANCTUARY DEEP PLATE
              (100% Free & Unredacted — Flighty "Chapter 1 Free" Engine)
              ============================================================== */}
          <section id="monograph-ch-1" className="monograph-chapter" aria-labelledby="mg-ch1-title">
            <header className="monograph-chapter__head">
              <div className="monograph-chapter__numeral">I</div>
              <div>
                <div className="monograph-chapter__eyebrow">
                  Cosmic Mirror &amp; #01 Lead Sanctuary Deep Plate
                </div>
                <h2 id="mg-ch1-title" className="monograph-chapter__title">
                  Where Your Sky Lands First
                </h2>
                <p className="monograph-chapter__intro">
                  Computed locally from your birth ephemeris across 12 celestial bodies (including
                  Chiron and the Lunar North Node) and {scoredCities.length} mapped global cities.
                </p>
              </div>
            </header>

            {/* Cosmic Mirror Signature Box */}
            <div className="monograph-mirror-box">
              <div className="monograph-mirror-box__kicker">
                {PLANET_GLYPHS[signature.dominantPlanet]} {formatPlanetLabel(signature.dominantPlanet)}{' '}
                {signature.dominantAngle} Signature · {signature.primaryCorridor}
              </div>
              <h3 className="monograph-mirror-box__headline">&ldquo;{signature.headline}&rdquo;</h3>
              <p className="monograph-prose" style={{ marginBottom: 0 }}>
                {signature.subline}
              </p>

              <div className="monograph-mirror-stats">
                <div>
                  <div className="monograph-stat-label">Lead Meridian</div>
                  <div className="monograph-stat-val">
                    {formatPlanetLabel(signature.dominantPlanet)} {signature.dominantAngle}
                  </div>
                </div>
                <div>
                  <div className="monograph-stat-label">Power Sanctuaries</div>
                  <div className="monograph-stat-val">{signature.powerCityCount} cities</div>
                </div>
                <div>
                  <div className="monograph-stat-label">Crucible Zones</div>
                  <div className="monograph-stat-val">{signature.cautionCityCount} mapped</div>
                </div>
                <div>
                  <div className="monograph-stat-label">Latitude Crossings</div>
                  <div className="monograph-stat-val">{parans.length} parans</div>
                </div>
              </div>
            </div>

            {leadCity && leadSummary && (
              <>
                <div className="monograph-city-header">
                  <div>
                    <div className="monograph-city-rank">
                      Rank #01 · Lead Sanctuary · {leadSummary.vibeTag}
                    </div>
                    <h3 className="monograph-city-name">
                      {leadCity.city.name}, <span>{leadCity.city.country}</span>
                    </h3>
                    <div className="monograph-city-coords">
                      {formatCoordPair(leadCity.city.lat, leadCity.city.lon)}
                      {leadCity.city.climate ? ` · ${leadCity.city.climate}` : ''}
                      {leadCity.city.tagline ? ` — ${leadCity.city.tagline}` : ''}
                    </div>
                  </div>
                  <div className="monograph-score-badge">
                    <span className="monograph-score-badge__num">{leadCity.overallScore}</span>
                    <span className="monograph-score-badge__label">Resonance</span>
                  </div>
                </div>

                {/* Lifestyle Tags */}
                {leadLifestyle.length > 0 && (
                  <div className="monograph-tag-row" aria-label="Lifestyle attributes">
                    {leadLifestyle.map((tag) => (
                      <span
                        key={tag.label}
                        className={`monograph-tag ${
                          tag.tone === 'stable'
                            ? 'monograph-tag--stable'
                            : tag.tone === 'bronze'
                              ? 'monograph-tag--bronze'
                              : ''
                        }`}
                      >
                        {tag.label}
                      </span>
                    ))}
                  </div>
                )}

                {/* Engraved Vector Regional Star-Map Plate (±14° lon/lat) */}
                <RegionalStarMapPlate
                  city={leadCity.city}
                  lines={lines}
                  parans={parans}
                  plateNumber="PLATE I"
                />

                {/* Goosebumps Verdict & Hold Gently Prompt */}
                <p className="monograph-prose">{leadSummary.verdict}</p>
                <div className="monograph-hold-gently">
                  <strong>Hold gently:</strong>
                  {leadSummary.watchOut}
                </div>

                {/* 5-Axis Telemetry Ledger */}
                <div className="monograph-axes" aria-label="Five-dimension score telemetry">
                  {DIMENSIONS.map((dim) => (
                    <div key={dim}>
                      <div className="monograph-axis-head">
                        <span className="monograph-axis-name">{dim}</span>
                        <span className="monograph-axis-val">{leadCity.scores[dim]}</span>
                      </div>
                      <div className="monograph-axis-track">
                        <div
                          className="monograph-axis-fill"
                          style={{ width: `${Math.max(4, Math.min(100, leadCity.scores[dim]))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Active Planetary Lines Table */}
                {leadCity.influences.length > 0 && (
                  <>
                    <h4 className="monograph-subhead">
                      Active Planetary Trajectories Inside {ORB_MAX_KM} km
                    </h4>
                    <div className="monograph-table-wrap">
                      <table className="monograph-table">
                        <thead>
                          <tr>
                            <th>Planetary Line</th>
                            <th className="num">Distance</th>
                            <th className="num">Orb</th>
                            <th>Lived Theme</th>
                          </tr>
                        </thead>
                        <tbody>
                          {leadCity.influences.slice(0, 5).map((inf) => {
                            const interp = getLineInterpretation(inf.planet, inf.angle);
                            const ink = PARCHMENT_PLANET_COLORS[inf.planet] ?? '#7d5824';
                            return (
                              <tr key={inf.lineId}>
                                <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                                  <span
                                    className="monograph-dot"
                                    style={{ backgroundColor: ink, marginRight: 7 }}
                                  />
                                  {PLANET_GLYPHS[inf.planet]} {formatPlanetLabel(inf.planet)}{' '}
                                  {inf.angle}
                                </td>
                                <td className="num">{inf.distanceKm.toFixed(1)} km</td>
                                <td className="num">{Math.round(inf.orbWeight * 100)}%</td>
                                <td>
                                  <strong>{interp.theme}.</strong> {interp.opportunities[0]}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}

                {/* Relocated Wheel + Natal -> Relocated Alter-Ego Narrative & House Shifts */}
                {leadDiff && leadShiftNarrative && (
                  <div className="monograph-wheel-spread">
                    <div>
                      <RelocatedWheel
                        chart={leadDiff.relocatedChart}
                        cityName={leadCity.city.name}
                        theme="parchment"
                        diff={leadDiff}
                        compact
                      />
                    </div>
                    <div>
                      <div className="monograph-city-rank">
                        Relocated Alter-Ego · {leadDiff.risingShiftLabel}
                      </div>
                      <h4
                        className="monograph-subhead"
                        style={{ marginTop: 2, marginBottom: 8 }}
                      >
                        {leadShiftNarrative.headline}
                      </h4>
                      <p className="monograph-prose" style={{ fontSize: '1.01rem' }}>
                        {leadShiftNarrative.body}
                      </p>
                      <p
                        className="monograph-prose"
                        style={{ fontSize: '0.96rem', color: 'var(--mg-muted)', marginBottom: 10 }}
                      >
                        <strong>Relocated Midheaven ({leadDiff.relocatedChart.mcSign}):</strong>{' '}
                        {getRelocatedSignNarrative(leadDiff.relocatedChart.mcSign, 'MC')}
                      </p>

                      {(leadDiff.keyShifts.length > 0
                        ? leadDiff.keyShifts
                        : leadDiff.shifts.filter((s) => s.shifted)
                      ).length > 0 && (
                        <>
                          <div className="monograph-stat-label" style={{ marginTop: 12 }}>
                            Key Natal → Relocated House Shifts
                          </div>
                          <ul className="monograph-shift-list">
                            {(leadDiff.keyShifts.length > 0
                              ? leadDiff.keyShifts
                              : leadDiff.shifts.filter((s) => s.shifted)
                            )
                              .slice(0, 4)
                              .map((shift) => (
                                <li key={shift.planet} className="monograph-shift-item">
                                  <span className="monograph-shift-badge">
                                    {PLANET_GLYPHS[shift.planet]} {formatHouseOrdinal(shift.natalHouse)} →{' '}
                                    {formatHouseOrdinal(shift.relocatedHouse)}
                                  </span>
                                  {shift.summary}
                                </li>
                              ))}
                          </ul>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {/* Parans Near Lead City Latitude */}
                {leadParans.length > 0 && (
                  <>
                    <h4 className="monograph-subhead">
                      Paran Latitude Crossings Near {Math.abs(leadCity.city.lat).toFixed(1)}°
                      {leadCity.city.lat >= 0 ? 'N' : 'S'}
                    </h4>
                    <div className="monograph-paran-grid">
                      {leadParans.map((p) => {
                        const narr = getParanNarrative(p.planetA, p.angleA, p.planetB, p.angleB);
                        return (
                          <div key={p.id} className="monograph-paran-card">
                            <div className="monograph-paran-card__title">
                              {PLANET_GLYPHS[p.planetA]} {narr.headline} ·{' '}
                              {Math.abs(p.lat).toFixed(1)}°{p.lat >= 0 ? 'N' : 'S'}
                            </div>
                            <p className="monograph-paran-card__body">{narr.body}</p>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </>
            )}
          </section>

          {/* ==============================================================
              GATING BOUNDARY — Flighty "Chapter 1 Free" Veil when Locked
              ============================================================== */}
          {!isUnlocked ? (
            <section
              id="monograph-lock-veil"
              className="monograph-veil"
              data-monograph-offer-mode={hasPurchasableVeilOffer ? 'offer' : 'neutral'}
              aria-label={
                hasPurchasableVeilOffer
                  ? 'Commission complete monograph edition'
                  : 'Chapter I free preview summary'
              }
            >
              <div className="monograph-veil__kicker">
                <Lock size={13} aria-hidden="true" />
                {hasPurchasableVeilOffer
                  ? 'Chapters II–VII Already Computed & Waiting Inside'
                  : 'Chapter I Free Preview Complete'}
              </div>
              <h2 className="monograph-veil__title">
                {hasPurchasableVeilOffer
                  ? 'Your Complete 30-Page Monograph Is Ready to Bind.'
                  : 'End of Your Chapter I Free Preview.'}
              </h2>
              <p className="monograph-veil__lead">
                {hasPurchasableVeilOffer ? (
                  <>
                    You have just read Chapter I—your complete #01 Lead Sanctuary plate. Six
                    additional personalized chapters have already been calculated locally for{' '}
                    {chartLabel} and unlock immediately for interactive reading and A4 print-to-PDF
                    export.
                  </>
                ) : activeBilling.phase === 'loading' ? (
                  <>
                    You have read Chapter I—your complete #01 Lead Sanctuary plate for {chartLabel}.
                    Full edition availability for Chapters II–VII is currently being checked. You
                    can keep reading or print Chapter I freely while status loads.
                  </>
                ) : (
                  <>
                    You have read Chapter I—your complete #01 Lead Sanctuary plate for {chartLabel}.
                    Full edition availability for Chapters II–VII could not be verified right now.
                    You can keep reading or print Chapter I freely.
                  </>
                )}
              </p>

              <div className="monograph-veil__chapters">
                <div className="monograph-veil__item">
                  <span className="monograph-veil__num">II</span>
                  <div>
                    <div className="monograph-veil__item-title">
                      Complete Top 20 Power Cities Compendium (#01–#20)
                    </div>
                    <div className="monograph-veil__item-desc">
                      All {top20.length} ranked sanctuaries with 5-axis ledgers, tight km orbs,
                      relocated rising signs, lifestyle tags, and bespoke editorial readings.
                    </div>
                  </div>
                </div>
                <div className="monograph-veil__item">
                  <span className="monograph-veil__num">III</span>
                  <div>
                    <div className="monograph-veil__item-title">
                      Shadow &amp; Crucible Avoidance Map ({top10Caution.length} Zones)
                    </div>
                    <div className="monograph-veil__item-desc">
                      Every high-tension Saturn, Pluto &amp; Mars zone with exact kilometer orbs
                      and lease or travel boundary strategies.
                    </div>
                  </div>
                </div>
                <div className="monograph-veil__item">
                  <span className="monograph-veil__num">IV</span>
                  <div>
                    <div className="monograph-veil__item-title">
                      2026–2027 Personal Transit Calendar ({personalTransits.length} Windows)
                    </div>
                    <div className="monograph-veil__item-desc">
                      Exact month-by-month outer-planet windows calculated against your natal
                      longitudes and relocated city angles.
                    </div>
                  </div>
                </div>
                <div className="monograph-veil__item">
                  <span className="monograph-veil__num">V</span>
                  <div>
                    <div className="monograph-veil__item-title">
                      ±15m Birth-Time Stability Audit Table
                    </div>
                    <div className="monograph-veil__item-desc">
                      {sensitivityResult
                        ? `${sensitivityResult.summary.highCount} high-stability cities verified across a 30-minute clock window.`
                        : 'Full 20-city score-spread and rank-range stability verification ledger.'}
                    </div>
                  </div>
                </div>
                <div className="monograph-veil__item">
                  <span className="monograph-veil__num">VI</span>
                  <div>
                    <div className="monograph-veil__item-title">
                      Relocated Solar Return &ldquo;Next Birthday Map&rdquo;
                    </div>
                    <div className="monograph-veil__item-desc">
                      {solarReturn
                        ? `Exact ${solarReturn.returnYear} Solar Return UTC instant + Top ${top5Birthday.length} birthday destinations and star map.`
                        : 'Exact upcoming birthday UTC return sky + Top 5 destinations.'}
                    </div>
                  </div>
                </div>
                <div className="monograph-veil__item">
                  <span className="monograph-veil__num">VII</span>
                  <div>
                    <div className="monograph-veil__item-title">
                      Shared Horizons &amp; Archival Print Colophon
                    </div>
                    <div className="monograph-veil__item-desc">
                      {top20Couples.length > 0
                        ? `All ${top20Couples.length} dual-chart compatibility destinations with ${partnerLabel || 'your partner'} plus complete print methodology.`
                        : 'Optional 20-city Couples addendum plus full VSOP87 archival print colophon.'}
                    </div>
                  </div>
                </div>
              </div>

              {hasPurchasableVeilOffer ? (
                <>
                  <div className="monograph-veil__actions">
                    {showPersonalCta && (
                      <button
                        type="button"
                        className="monograph-btn monograph-btn--gold monograph-btn--lg"
                        onClick={() => handleRequestVerifiedUnlock('personal')}
                      >
                        Commission Complete 30-Page Edition — {offers.personal.priceDisplay}
                        <ArrowRight size={16} aria-hidden="true" />
                      </button>
                    )}
                    {showCouplesCta && (
                      <button
                        type="button"
                        className="monograph-btn monograph-btn--ghost monograph-btn--lg"
                        onClick={() => handleRequestVerifiedUnlock('couples')}
                      >
                        Couples &amp; Shared Horizons — {offers.couples.priceDisplay}
                      </button>
                    )}
                  </div>

                  <div className="monograph-veil__trust">
                    <span>
                      <Check size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} aria-hidden="true" />
                      One-time payment · Never auto-renews
                    </span>
                    <span>
                      <ShieldCheck size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} aria-hidden="true" />
                      Instant interactive + A4 Print-PDF
                    </span>
                    <span>14-day satisfaction refund</span>
                    <span>Already purchased? Email hello@mapyourstars.com with your receipt before upgrading</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="monograph-veil__actions">
                    <button
                      type="button"
                      className="monograph-btn monograph-btn--ghost monograph-btn--lg"
                      onClick={() => scrollToChapter(1)}
                    >
                      Return to Chapter I Preview
                    </button>
                    <button
                      type="button"
                      className="monograph-btn monograph-btn--ghost monograph-btn--lg"
                      onClick={onClose}
                    >
                      Return to Atlas Studio
                    </button>
                  </div>

                  <div className="monograph-veil__trust">
                    <span>
                      <ShieldCheck size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} aria-hidden="true" />
                      Chapter I free preview · Computed locally in your browser
                    </span>
                  </div>
                </>
              )}
            </section>
          ) : (
            <>
              {/* ==============================================================
                  CHAPTER II — COMPLETE TOP 20 POWER CITIES COMPENDIUM (#01–#20)
                  ============================================================== */}
              <section id="monograph-ch-2" className="monograph-chapter" aria-labelledby="mg-ch2-title">
                <header className="monograph-chapter__head">
                  <div className="monograph-chapter__numeral">II</div>
                  <div>
                    <div className="monograph-chapter__eyebrow">
                      Complete Top 20 Power Cities Compendium
                    </div>
                    <h2 id="mg-ch2-title" className="monograph-chapter__title">
                      Sanctuaries #01 through #{String(top20.length).padStart(2, '0')}
                    </h2>
                    <p className="monograph-chapter__intro">
                      Every leading destination ranked across Career, Love, Wealth, Peace, and Nomad
                      resonance inside a {ORB_MAX_KM} km raised-cosine orb—paired with relocated
                      rising signs, practical lifestyle attributes, and exact kilometer distances.
                    </p>
                  </div>
                </header>

                {/* Glanceable 20-City Executive Index */}
                <div className="monograph-table-wrap" style={{ marginBottom: 26 }}>
                  <table className="monograph-table">
                    <thead>
                      <tr>
                        <th>Rank</th>
                        <th>Destination</th>
                        <th>Lead Planetary Line</th>
                        <th>Relocated Rising</th>
                        <th className="num">Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {top20.map((entry, idx) => {
                        const leadLine = entry.influences[0] ?? entry.closestLine;
                        const relAsc = top20RisingById.get(entry.city.id);
                        return (
                          <tr key={`idx-${entry.city.id}`}>
                            <td style={{ fontFamily: 'var(--font-mono, monospace)', color: 'var(--mg-bronze)' }}>
                              #{String(idx + 1).padStart(2, '0')}
                            </td>
                            <td>
                              <strong>{entry.city.name}</strong>,{' '}
                              <span style={{ color: 'var(--mg-muted)' }}>{entry.city.country}</span>
                            </td>
                            <td style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: '0.78rem' }}>
                              {leadLine
                                ? `${PLANET_GLYPHS[leadLine.planet]} ${formatPlanetLabel(leadLine.planet)} ${leadLine.angle} · ${Math.round(leadLine.distanceKm)} km`
                                : 'Open horizon'}
                            </td>
                            <td>
                              {relAsc ? `${ZODIAC_GLYPHS[relAsc]} ${relAsc}` : '—'}
                            </td>
                            <td className="num" style={{ fontWeight: 600, color: 'var(--mg-bronze)' }}>
                              {entry.overallScore}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Full Structured Editorial Entries for All 20 Power Cities */}
                {top20.map((entry, idx) => {
                  const summary = getCityAnswerSummary(entry);
                  const relAsc = top20RisingById.get(entry.city.id);
                  const lifestyle = formatLifestyleTags(entry.city);
                  const rankStr = String(idx + 1).padStart(2, '0');

                  return (
                    <div key={entry.city.id} className="monograph-city-card">
                      <div className="monograph-city-header">
                        <div>
                          <div className="monograph-city-rank">
                            Sanctuary #{rankStr} · {summary.vibeTag}
                            {relAsc ? ` · ${ZODIAC_GLYPHS[relAsc]} ${relAsc} Rising` : ''}
                          </div>
                          <h3 className="monograph-city-name">
                            {entry.city.name}, <span>{entry.city.country}</span>
                          </h3>
                          <div className="monograph-city-coords">
                            {formatCoordPair(entry.city.lat, entry.city.lon)}
                            {entry.city.climate ? ` · ${entry.city.climate}` : ''}
                          </div>
                        </div>
                        <div className="monograph-score-badge">
                          <span className="monograph-score-badge__num">{entry.overallScore}</span>
                          <span className="monograph-score-badge__label">Overall</span>
                        </div>
                      </div>

                      {/* Tightest Planetary Lines & Lifestyle Tags */}
                      <div className="monograph-tag-row">
                        {entry.influences.slice(0, 3).map((inf) => (
                          <span key={inf.lineId} className="monograph-tag monograph-tag--mono monograph-tag--bronze">
                            <span
                              className="monograph-dot"
                              style={{ backgroundColor: PARCHMENT_PLANET_COLORS[inf.planet] }}
                            />
                            {PLANET_GLYPHS[inf.planet]} {formatPlanetLabel(inf.planet)} {inf.angle}{' '}
                            · {inf.distanceKm.toFixed(1)} km
                          </span>
                        ))}
                        {entry.influences.length === 0 && entry.closestLine && (
                          <span className="monograph-tag monograph-tag--mono">
                            Nearest: {PLANET_GLYPHS[entry.closestLine.planet]}{' '}
                            {formatPlanetLabel(entry.closestLine.planet)} {entry.closestLine.angle}{' '}
                            · {Math.round(entry.closestLine.distanceKm)} km
                          </span>
                        )}
                        {lifestyle.map((tag) => (
                          <span
                            key={tag.label}
                            className={`monograph-tag ${tag.tone === 'stable' ? 'monograph-tag--stable' : ''}`}
                          >
                            {tag.label}
                          </span>
                        ))}
                      </div>

                      {/* Mini Engraved Regional Map Plates for #02 and #03 */}
                      {(idx === 1 || idx === 2) && (
                        <RegionalStarMapPlate
                          city={entry.city}
                          lines={lines}
                          parans={parans}
                          plateNumber={idx === 1 ? 'PLATE II' : 'PLATE III'}
                          compact
                        />
                      )}

                      {/* 5-Axis Bar Ledger */}
                      <div className="monograph-axes">
                        {DIMENSIONS.map((dim) => (
                          <div key={dim}>
                            <div className="monograph-axis-head">
                              <span className="monograph-axis-name">{dim}</span>
                              <span className="monograph-axis-val">{entry.scores[dim]}</span>
                            </div>
                            <div className="monograph-axis-track">
                              <div
                                className="monograph-axis-fill"
                                style={{ width: `${Math.max(4, Math.min(100, entry.scores[dim]))}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      <p className="monograph-prose" style={{ marginBottom: 8 }}>
                        {summary.verdict}
                      </p>
                      <div className="monograph-hold-gently">
                        <strong>Hold gently:</strong>
                        {summary.watchOut}
                      </div>
                    </div>
                  );
                })}
              </section>

              {/* ==============================================================
                  CHAPTER III — SHADOW & CRUCIBLE AVOIDANCE MAP (TOP 10 ZONES)
                  ============================================================== */}
              <section id="monograph-ch-3" className="monograph-chapter" aria-labelledby="mg-ch3-title">
                <header className="monograph-chapter__head">
                  <div className="monograph-chapter__numeral">III</div>
                  <div>
                    <div className="monograph-chapter__eyebrow">
                      Shadow &amp; Crucible Avoidance Map
                    </div>
                    <h2 id="mg-ch3-title" className="monograph-chapter__title">
                      High-Tension Saturn, Pluto &amp; Mars Corridors
                    </h2>
                    <p className="monograph-chapter__intro">
                      Knowing where life asks twice the effort for half the ease can save years of
                      avoidable friction. These destinations are never &ldquo;forbidden&rdquo;—they
                      are proving grounds best entered with clear timelines and deliberate boundaries.
                    </p>
                  </div>
                </header>

                {top10Caution.length === 0 ? (
                  <p className="monograph-prose">
                    No curated global destinations fell inside the tight high-tension Saturn, Pluto,
                    or Mars crucible threshold for this chart.
                  </p>
                ) : (
                  top10Caution.map((item, idx) => {
                    const dom = item.dominantLine;
                    return (
                      <div key={item.city.id} className="monograph-caution-card">
                        <div className="monograph-city-header" style={{ marginBottom: 8 }}>
                          <div>
                            <div className="monograph-city-rank" style={{ color: 'var(--mg-caution)' }}>
                              <AlertTriangle
                                size={12}
                                style={{ verticalAlign: '-2px', marginRight: 5 }}
                                aria-hidden="true"
                              />
                              Crucible Zone C-{String(idx + 1).padStart(2, '0')} ·{' '}
                              {formatCoordPair(item.city.lat, item.city.lon)}
                            </div>
                            <h3 className="monograph-city-name">
                              {item.city.name}, <span>{item.city.country}</span>
                            </h3>
                            <div className="monograph-tag-row" style={{ margin: '6px 0 0' }}>
                              <span className="monograph-tag monograph-tag--caution monograph-tag--mono">
                                {PLANET_GLYPHS[dom.planet]} {formatPlanetLabel(dom.planet)}{' '}
                                {dom.angle} · {dom.distanceKm.toFixed(1)} km
                              </span>
                            </div>
                          </div>
                          <div className="monograph-score-badge monograph-score-badge--caution">
                            <span className="monograph-score-badge__num">{item.frictionScore}</span>
                            <span className="monograph-score-badge__label">Tension</span>
                          </div>
                        </div>

                        <h4 className="monograph-caution-card__headline">
                          &ldquo;{item.headline}&rdquo;
                        </h4>
                        <p className="monograph-prose" style={{ marginBottom: 0 }}>
                          {item.cautionNote}
                        </p>
                        <div className="monograph-caution-strategy">
                          <strong>Lease &amp; Travel Boundary:</strong>{' '}
                          {getCrucibleStrategy(dom.planet, dom.angle)}
                        </div>
                      </div>
                    );
                  })
                )}
              </section>

              {/* ==============================================================
                  CHAPTER IV — PERSONAL 2026–2027 MONTH-BY-MONTH TRANSIT CALENDAR
                  ============================================================== */}
              <section id="monograph-ch-4" className="monograph-chapter" aria-labelledby="mg-ch4-title">
                <header className="monograph-chapter__head">
                  <div className="monograph-chapter__numeral">IV</div>
                  <div>
                    <div className="monograph-chapter__eyebrow">
                      Personal 2026–2027 Timing Ledger
                    </div>
                    <h2 id="mg-ch4-title" className="monograph-chapter__title">
                      Month-by-Month Outer-Planet Transit Calendar
                    </h2>
                    <p className="monograph-chapter__intro">
                      Every window below is computed exclusively against {chartLabel}&rsquo;s natal
                      planetary longitudes and top-city relocated angles within a strict 2.0° orb
                      across Jupiter, Saturn, Uranus, Neptune, and Pluto.
                    </p>
                  </div>
                </header>

                {personalTransits.length === 0 ? (
                  <p className="monograph-prose">
                    No slow outer-planet aspects entered the strict 2.0° exact orb window across
                    2026–2027—signaling a steadier stretch governed by your own chosen rhythm rather
                    than abrupt external pressure.
                  </p>
                ) : (
                  <div className="monograph-transit-list">
                    {personalTransits.map((win) => {
                      const ink = PARCHMENT_PLANET_COLORS[win.transitPlanet] ?? '#7d5824';
                      const toneClass =
                        win.tone === 'harmonious'
                          ? 'monograph-tag--stable'
                          : win.tone === 'dynamic'
                            ? 'monograph-tag--caution'
                            : 'monograph-tag--bronze';
                      return (
                        <div key={win.id} className="monograph-transit-card">
                          <div className="monograph-transit-date">
                            <div className="monograph-transit-month">
                              <CalendarClock
                                size={12}
                                style={{ verticalAlign: '-2px', marginRight: 5 }}
                                aria-hidden="true"
                              />
                              {win.monthLabel}
                            </div>
                            <div className="monograph-transit-orb">
                              Orb {win.orbDeg.toFixed(1)}° · {win.aspect}
                            </div>
                            <div style={{ marginTop: 8 }}>
                              <span className={`monograph-tag ${toneClass}`}>
                                {win.tone === 'harmonious'
                                  ? 'Opening'
                                  : win.tone === 'dynamic'
                                    ? 'Pivot'
                                    : 'Nuanced'}
                              </span>
                            </div>
                          </div>

                          <div>
                            <div className="monograph-tag-row" style={{ marginTop: 0, marginBottom: 6 }}>
                              <span className="monograph-tag monograph-tag--mono" style={{ color: ink }}>
                                {PLANET_GLYPHS[win.transitPlanet]}{' '}
                                {formatPlanetLabel(win.transitPlanet)} {ASPECT_SYMBOLS[win.aspect]}{' '}
                                {win.targetLabel}
                              </span>
                              {win.cityName && (
                                <span className="monograph-tag monograph-tag--bronze">
                                  City Activation · {win.cityName}
                                </span>
                              )}
                            </div>
                            <h3 className="monograph-transit-headline">{win.headline}</h3>
                            <p className="monograph-prose" style={{ marginBottom: 0, fontSize: '1.01rem' }}>
                              {win.note}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* ==============================================================
                  CHAPTER V — ±15m BIRTH-TIME SENSITIVITY & STABILITY AUDIT TABLE
                  ============================================================== */}
              <section id="monograph-ch-5" className="monograph-chapter" aria-labelledby="mg-ch5-title">
                <header className="monograph-chapter__head">
                  <div className="monograph-chapter__numeral">V</div>
                  <div>
                    <div className="monograph-chapter__eyebrow">
                      Clock-Uncertainty Verification Ledger
                    </div>
                    <h2 id="mg-ch5-title" className="monograph-chapter__title">
                      ±15-Minute Birth-Time Sensitivity &amp; Stability Audit
                    </h2>
                    <p className="monograph-chapter__intro">
                      Hospital records are frequently rounded by ten to fifteen minutes. Because
                      Earth rotates 0.25° per minute, this audit tests whether each top sanctuary
                      holds steady across a full 30-minute bracket around {birthInput.birthTime}.
                    </p>
                  </div>
                </header>

                {sensitivityResult && stabilityRows.length > 0 ? (
                  <>
                    <div className="monograph-mirror-stats" style={{ marginTop: 0, marginBottom: 20 }}>
                      <div>
                        <div className="monograph-stat-label">High Stability (≤ 5 pt)</div>
                        <div className="monograph-stat-val" style={{ color: 'var(--mg-positive)' }}>
                          {sensitivityResult.summary.highCount} cities
                        </div>
                      </div>
                      <div>
                        <div className="monograph-stat-label">Medium Shift (6–14 pt)</div>
                        <div className="monograph-stat-val" style={{ color: 'var(--mg-bronze)' }}>
                          {sensitivityResult.summary.mediumCount} cities
                        </div>
                      </div>
                      <div>
                        <div className="monograph-stat-label">Time-Sensitive (≥ 15 pt)</div>
                        <div className="monograph-stat-val" style={{ color: 'var(--mg-caution)' }}>
                          {sensitivityResult.summary.sensitiveCount} cities
                        </div>
                      </div>
                      <div>
                        <div className="monograph-stat-label">Mean Score Spread</div>
                        <div className="monograph-stat-val">
                          {sensitivityResult.summary.averageSpread.toFixed(1)} pts
                        </div>
                      </div>
                    </div>

                    <div className="monograph-table-wrap">
                      <table className="monograph-table">
                        <thead>
                          <tr>
                            <th>City</th>
                            <th className="num">Primary Rank</th>
                            <th className="num">Score</th>
                            <th className="num">Score Spread</th>
                            <th className="num">Rank Range</th>
                            <th>Stability</th>
                          </tr>
                        </thead>
                        <tbody>
                          {stabilityRows.map((row) => (
                            <tr key={row.city.id}>
                              <td>
                                <strong>{row.city.name}</strong>,{' '}
                                <span style={{ color: 'var(--mg-muted)' }}>{row.city.country}</span>
                              </td>
                              <td className="num">#{row.primaryRank}</td>
                              <td className="num" style={{ fontWeight: 600 }}>
                                {row.primaryScore}
                              </td>
                              <td className="num">
                                ±{(row.scoreSpread / 2).toFixed(1)} ({row.scoreSpread}{' '}
                                {row.scoreSpread === 1 ? 'pt' : 'pts'})
                              </td>
                              <td className="num">
                                #{row.rankMin}–#{row.rankMax}
                              </td>
                              <td>
                                <span className={`monograph-pill monograph-pill--${row.stability}`}>
                                  {row.stability}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  <div className="monograph-colophon" style={{ marginTop: 0 }}>
                    <h3>Birth-Time Sensitivity Check Not Currently Computed</h3>
                    <p style={{ margin: 0 }}>
                      Activate the <strong>±15m</strong> birth-time sensitivity audit in the main
                      Studio toolbar before printing to populate the complete 20-city score-spread
                      and rank-range verification table for {birthInput.birthTime}.
                    </p>
                  </div>
                )}
              </section>

              {/* ==============================================================
                  CHAPTER VI — RELOCATED SOLAR RETURN ("NEXT BIRTHDAY MAP")
                  ============================================================== */}
              <section id="monograph-ch-6" className="monograph-chapter" aria-labelledby="mg-ch6-title">
                <header className="monograph-chapter__head">
                  <div className="monograph-chapter__numeral">VI</div>
                  <div>
                    <div className="monograph-chapter__eyebrow">
                      Relocated Solar Return · Next Birthday Map
                      {hasBirthdayAddon ? ' · Birthday Chapter Active' : ''}
                    </div>
                    <h2 id="mg-ch6-title" className="monograph-chapter__title">
                      Where to Stand When Your Sun Returns
                    </h2>
                    <p className="monograph-chapter__intro">
                      Once each year, the transiting Sun returns to the exact ecliptic arc-second it
                      occupied at your birth. Greeting that solar instant in a deliberate city sets
                      a distinct relocated rising sign and angular theme for the twelve months ahead.
                    </p>
                  </div>
                </header>

                {solarReturn ? (
                  <>
                    <div className="monograph-solar-banner">
                      <div>
                        <div className="monograph-stat-label">Solar Return Year</div>
                        <div className="monograph-stat-val">
                          <Sun
                            size={13}
                            style={{ verticalAlign: '-2px', marginRight: 5, color: 'var(--mg-bronze)' }}
                            aria-hidden="true"
                          />
                          {solarReturn.returnYear} Solar Revolution
                        </div>
                      </div>
                      <div>
                        <div className="monograph-stat-label">Exact Return UTC Instant</div>
                        <div className="monograph-stat-val">
                          {solarReturn.returnUtcIso.replace('.000Z', 'Z')}
                        </div>
                      </div>
                      <div>
                        <div className="monograph-stat-label">Natal &amp; Return Sun Degree</div>
                        <div className="monograph-stat-val">
                          {formatEclipticZodiac(solarReturn.natalSunLon)}
                        </div>
                      </div>
                    </div>

                    {hasBirthdayAddon && top5Birthday.length > 0 && (
                      <section className="birthday-sheet">
                        <h3>Birthday add-on · Your local return times</h3>
                        <p className="monograph-prose">Use the local calendar date in each destination. All five entries mark the same instant as the UTC time above.</p>
                        <table className="monograph-table">
                          <thead><tr><th>Destination</th><th>Local solar return</th></tr></thead>
                          <tbody>{top5Birthday.map(({city}) => (
                            <tr key={city.id}><td>{city.name}</td><td>{new Intl.DateTimeFormat('en-US', {
                              timeZone:city.tz, dateStyle:'medium', timeStyle:'long',
                            }).format(new Date(solarReturn.returnUtcIso))}</td></tr>
                          ))}</tbody>
                        </table>
                      </section>
                    )}
                    {top5Birthday[0] && (
                      <RegionalStarMapPlate
                        city={top5Birthday[0].city}
                        lines={solarReturn.lines}
                        plateNumber={`PLATE IV · ${solarReturn.returnYear} SOLAR RETURN`}
                        caption={`Solar Return sky plate for ${top5Birthday[0].city.name}, ${top5Birthday[0].city.country} at ${solarReturn.returnUtcIso.replace('.000Z', 'Z')}.`}
                        compact
                      />
                    )}

                    {top5Birthday.length > 0 ? (
                      <>
                        <h3 className="monograph-subhead">
                          Top {top5Birthday.length} Birthday Destinations for {solarReturn.returnYear}
                        </h3>
                        {top5Birthday.map((bCity, idx) => (
                          <div key={bCity.city.id} className="monograph-birthday-card">
                            <div className="monograph-city-header" style={{ marginBottom: 8 }}>
                              <div>
                                <div className="monograph-city-rank">
                                  Birthday Destination #0{idx + 1} ·{' '}
                                  {ZODIAC_GLYPHS[bCity.relocatedAscSign]} {bCity.relocatedAscSign}{' '}
                                  Solar Return Rising
                                </div>
                                <h4 className="monograph-city-name" style={{ fontSize: '1.36rem' }}>
                                  {bCity.city.name}, <span>{bCity.city.country}</span>
                                </h4>
                                <div className="monograph-tag-row" style={{ margin: '6px 0 0' }}>
                                  {bCity.dominantLine && (
                                    <span className="monograph-tag monograph-tag--bronze monograph-tag--mono">
                                      <span
                                        className="monograph-dot"
                                        style={{
                                          backgroundColor:
                                            PARCHMENT_PLANET_COLORS[bCity.dominantLine.planet],
                                        }}
                                      />
                                      SR {PLANET_GLYPHS[bCity.dominantLine.planet]}{' '}
                                      {formatPlanetLabel(bCity.dominantLine.planet)}{' '}
                                      {bCity.dominantLine.angle} ·{' '}
                                      {Math.round(bCity.dominantLine.distanceKm)} km
                                    </span>
                                  )}
                                  <span className="monograph-tag">
                                    {formatCoordPair(bCity.city.lat, bCity.city.lon)}
                                  </span>
                                </div>
                              </div>
                              <div className="monograph-score-badge">
                                <span className="monograph-score-badge__num">
                                  {bCity.birthdayScore}
                                </span>
                                <span className="monograph-score-badge__label">Birthday</span>
                              </div>
                            </div>
                            <p
                              className="monograph-prose"
                              style={{ fontWeight: 600, marginBottom: 4, color: 'var(--mg-ink)' }}
                            >
                              {bCity.headline}
                            </p>
                            <p className="monograph-prose" style={{ marginBottom: 0 }}>
                              {bCity.theme}
                            </p>
                          </div>
                        ))}
                      </>
                    ) : (
                      <p className="monograph-prose">
                        Solar Return UTC instant locked—select global cities in Studio to rank your
                        top birthday destinations.
                      </p>
                    )}
                  </>
                ) : (
                  <div className="monograph-colophon" style={{ marginTop: 0 }}>
                    <h3>Solar Return Chapter Pending</h3>
                    <p style={{ margin: 0 }}>
                      Your next Solar Return instant has not yet been computed for this session.
                      Return to the Studio Birthday tab to calculate your upcoming birthday map and
                      top 5 destinations.
                    </p>
                  </div>
                )}
              </section>

              {/* ==============================================================
                  CHAPTER VII — COUPLES / SHARED HORIZONS & ARCHIVAL COLOPHON
                  ============================================================== */}
              <section id="monograph-ch-7" className="monograph-chapter" aria-labelledby="mg-ch7-title">
                <header className="monograph-chapter__head">
                  <div className="monograph-chapter__numeral">VII</div>
                  <div>
                    <div className="monograph-chapter__eyebrow">
                      {top20Couples.length > 0
                        ? 'Couples & Shared Horizons Addendum · Archival Colophon'
                        : 'Archival Colophon & Astronomical Methodology'}
                    </div>
                    <h2 id="mg-ch7-title" className="monograph-chapter__title">
                      {top20Couples.length > 0
                        ? `${chartLabel} × ${partnerLabel || 'Partner'} · Shared Horizons`
                        : 'Archival Colophon & Method'}
                    </h2>
                    <p className="monograph-chapter__intro">
                      {top20Couples.length > 0
                        ? `All ${top20Couples.length} dual-chart power cities ranked for balanced resonance between both birth skies, followed by full edition documentation.`
                        : 'Deterministic astronomical specifications, local-privacy guarantee, and cultural self-reflection framing for this personal volume.'}
                    </p>
                  </div>
                </header>

                {top20Couples.length > 0 && (
                  <>
                    <h3 className="monograph-subhead" style={{ marginTop: 0 }}>
                      <Users
                        size={16}
                        style={{ verticalAlign: '-2px', marginRight: 7, color: 'var(--mg-bronze)' }}
                        aria-hidden="true"
                      />
                      Lead Shared Sanctuaries
                    </h3>
                    <div className="monograph-couples-grid">
                      {top20Couples.slice(0, 3).map((c, idx) => (
                        <div key={c.city.id} className="monograph-couple-card">
                          <div className="monograph-city-rank">Shared #0{idx + 1}</div>
                          <div
                            style={{
                              fontFamily: 'var(--font-display, Georgia, serif)',
                              fontSize: '1.22rem',
                              fontWeight: 500,
                              marginBottom: 4,
                            }}
                          >
                            {c.city.name}
                          </div>
                          <div
                            style={{
                              fontFamily: 'var(--font-mono, monospace)',
                              fontSize: '0.78rem',
                              color: 'var(--mg-bronze)',
                              marginBottom: 8,
                            }}
                          >
                            Combined {c.coupleScore} · Balance {c.balanceScore}%
                          </div>
                          <div
                            style={{
                              fontFamily: 'var(--font-sans, sans-serif)',
                              fontSize: '0.78rem',
                              color: 'var(--mg-muted)',
                            }}
                          >
                            A: {c.scoreA.overallScore} · B: {c.scoreB.overallScore}
                            {c.echoPlanets.length > 0
                              ? ` · Echo: ${c.echoPlanets.map((p) => formatPlanetShort(p)).join(', ')}`
                              : ''}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="monograph-table-wrap">
                      <table className="monograph-table">
                        <thead>
                          <tr>
                            <th>Rank</th>
                            <th>Shared Destination</th>
                            <th className="num">Combined</th>
                            <th className="num">Chart A</th>
                            <th className="num">Chart B</th>
                            <th className="num">Balance</th>
                            <th>Echo Planets</th>
                          </tr>
                        </thead>
                        <tbody>
                          {top20Couples.map((row, idx) => (
                            <tr key={row.city.id}>
                              <td style={{ fontFamily: 'var(--font-mono, monospace)', color: 'var(--mg-bronze)' }}>
                                #{String(idx + 1).padStart(2, '0')}
                              </td>
                              <td>
                                <strong>{row.city.name}</strong>,{' '}
                                <span style={{ color: 'var(--mg-muted)' }}>{row.city.country}</span>
                              </td>
                              <td className="num" style={{ fontWeight: 600, color: 'var(--mg-bronze)' }}>
                                {row.coupleScore}
                              </td>
                              <td className="num">{row.scoreA.overallScore}</td>
                              <td className="num">{row.scoreB.overallScore}</td>
                              <td className="num">{row.balanceScore}%</td>
                              <td style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: '0.76rem' }}>
                                {row.echoPlanets.length > 0
                                  ? row.echoPlanets
                                      .map((p) => `${PLANET_GLYPHS[p]} ${formatPlanetShort(p)}`)
                                      .join(' · ')
                                  : row.hasIntersection
                                    ? 'Dual orb active'
                                    : 'Balanced field'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}

                {/* Archival Colophon & Methodology */}
                <aside className="monograph-colophon" aria-label="Archival colophon and disclaimer">
                  <h3>Archival Colophon &amp; Astronomical Method</h3>
                  <p style={{ margin: '0 0 10px' }}>
                    <strong>Ephemeris &amp; Geometry:</strong> Prepared locally in your browser for{' '}
                    <strong>{chartLabel}</strong> ({birthInput.birthDate} {birthInput.birthTime},{' '}
                    {birthInput.tz}, UTC {cleanUtc}) using deterministic VSOP87 planetary series,
                    osculating Keplerian Chiron elements, and Meeus Lunar North Node equations. All
                    48 planetary trajectories (12 bodies across MC, IC, ASC, and DSC), Whole-Sign
                    relocated charts, latitude parans, and raised-cosine {ORB_MAX_KM} km orbs are
                    computed client-side—your birth record is never uploaded to a remote server.
                  </p>
                  <p style={{ margin: 0 }}>
                    <strong>Cultural Self-Reflection Notice:</strong> MapYourStars is an original
                    digital publication pairing deterministic astronomical projections with literary
                    editorial commentary strictly for cultural self-reflection, creative inquiry, and
                    travel inspiration. It does not constitute legal, immigration, medical,
                    psychological, or financial advice; real-world relocation choices should always
                    rest on practical research, community ties, and qualified professional counsel.
                  </p>
                </aside>
              </section>
              <section className="monograph-chapter edition-shortlist">
                <h2 className="monograph-chapter__title">Your city comparison</h2>
                <p className="monograph-prose">The three highest-ranked places for {chartLabel}, compared by theme. Choose the theme that matters most to you, then check how well it fits your daily routine.</p>
                {top20.slice(0,3).map((r, i) => (
                  <div key={r.city.id}>
                    <h3>{i+1}. {r.city.name}, {r.city.country}</h3>
                    <p>Overall {r.overallScore} · Career {r.scores.Career} · Love {r.scores.Love} · Peace {r.scores.Peace} · Nomad {r.scores.Nomad}</p>
                    <p>{r.city.tagline}</p>
                    <p>{['What would an ordinary weekday here feel like?', 'Which local connections could you build before a visit?', 'What would you want to test on a short stay?'][i]}</p>
                    <hr />
                  </div>
                ))}
              </section>
            </>
          )}
        </article>
      </div>
      <PricingExitSurvey
        surface="monograph_veil"
        path="/"
        source="monograph_veil_exit_bubble"
        sku={showPersonalCta ? 'personal' : 'couples'}
        disabled={isUnlocked || !hasPurchasableVeilOffer}
        scrollContainerRef={scrollRef}
      />
    </div>
  );
}

export default MonographReader;
