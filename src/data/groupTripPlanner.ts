import type { Angle, BirthInput, CityLocation, CityScoreResult, DimensionScores, LineInfluence, Planet } from '../engine/types';
import { ORB_MAX_KM, computeChartFromBirthInput, scoreCities } from '../engine';
import { COMMON_TIMEZONES } from './honeymoonGuide';

export { COMMON_TIMEZONES };

export const GROUP_TRIP_PATH = '/group-astrocartography-trip-planner';
export const GROUP_TRIP_LASTMOD = '2027-01-02';
export const GROUP_TRIP_TITLE =
  'Group Astrocartography Trip Planner: Shared City Scorer (2–6) | MapYourStars';
export const GROUP_TRIP_HEADLINE =
  'Group Astrocartography Trip Planner: Score Shared Destinations for 2–6 Travelers';
export const GROUP_TRIP_DESCRIPTION =
  'Plan a friends trip, team offsite, or nomad stay with 2–6 birth charts. Score shared city overlaps, avoid crucible friction, and preview your AI dossier.';

export type GroupTripCohort = 'all' | 'friends' | 'offsite' | 'nomad' | 'retreat';
export type GroupRegionFilter = 'all' | 'europe' | 'asia' | 'americas' | 'value' | 'coastal';

export const TRAVELER_ORBIT_COLORS = [
  '#E0BE78',
  '#82BFC6',
  '#D48A9A',
  '#9A8CC9',
  '#7EC4A8',
  '#D98C7A',
] as const;

export interface GroupDestinationSpec {
  id: string;
  cohorts: readonly Exclude<GroupTripCohort, 'all'>[];
  seasonHint: string;
  budgetHint: 'Value' | 'Moderate' | 'Premium';
  groupFitNote: string;
}

export const GROUP_TRIP_DESTINATIONS: readonly GroupDestinationSpec[] = [
  {
    id: 'lisbon',
    cohorts: ['friends', 'offsite', 'nomad'],
    seasonHint: 'Apr–Jun & Sep–Oct',
    budgetHint: 'Moderate',
    groupFitNote: 'Walkable hilly neighborhoods, fiber-ready loft studios in Príncipe Real, and easy coastal train escapes for groups of 3–6.',
  },
  {
    id: 'barcelona',
    cohorts: ['friends', 'offsite', 'nomad'],
    seasonHint: 'May–Jun & Sep–Oct',
    budgetHint: 'Moderate',
    groupFitNote: 'Direct international flights, long-table tapas culture, and Eixample apartments sized for multi-room team or friend stays.',
  },
  {
    id: 'porto',
    cohorts: ['friends', 'retreat', 'nomad'],
    seasonHint: 'May–Sep',
    budgetHint: 'Value',
    groupFitNote: 'Compact riverfront quarters and Douro Valley day trips with noticeably calmer logistics and friendlier per-person budgets.',
  },
  {
    id: 'split',
    cohorts: ['friends', 'retreat'],
    seasonHint: 'May–Jun & Sep',
    budgetHint: 'Value',
    groupFitNote: 'Adriatic ferry hub for island day-charters to Hvar and Brač; ideal when a friend group wants sea swims plus lively old-town dinners.',
  },
  {
    id: 'florence',
    cohorts: ['friends', 'retreat'],
    seasonHint: 'Apr–Jun & Sep–Oct',
    budgetHint: 'Moderate',
    groupFitNote: 'Shared Tuscan villas 25 minutes from rail links pair gallery mornings with unhurried courtyard dinners for small cohorts.',
  },
  {
    id: 'athens',
    cohorts: ['friends', 'nomad', 'offsite'],
    seasonHint: 'Apr–Jun & Sep–Nov',
    budgetHint: 'Moderate',
    groupFitNote: 'Rooftop terraces, reliable coworking pockets in Koukaki and Kolonaki, and quick Piraeus ferries to Aegean islands.',
  },
  {
    id: 'prague',
    cohorts: ['friends', 'offsite', 'nomad'],
    seasonHint: 'May–Jun & Sep–Oct',
    budgetHint: 'Moderate',
    groupFitNote: 'Central European rail hub with walkable meeting venues, quiet garden cafés, and crisp autumn light for focused sprints.',
  },
  {
    id: 'budapest',
    cohorts: ['friends', 'nomad', 'offsite'],
    seasonHint: 'Apr–Jun & Sep–Oct',
    budgetHint: 'Value',
    groupFitNote: 'Thermal bath afternoons, spacious Pest flats, and strong value for bootstrapped remote teams or reunion weekends.',
  },
  {
    id: 'reykjavik',
    cohorts: ['friends', 'retreat', 'offsite'],
    seasonHint: 'Jun–Aug & Sep–Mar',
    budgetHint: 'Premium',
    groupFitNote: 'Mid-Atlantic flight bridge between North America and Europe; geothermal lagoons and Ring Road vans suit tight-knit crews.',
  },
  {
    id: 'tokyo',
    cohorts: ['friends', 'offsite', 'nomad'],
    seasonHint: 'Mar–May & Oct–Nov',
    budgetHint: 'Premium',
    groupFitNote: 'Precision rail, late-night izakayas, and high-focus cafés; split into pairs for small-counter dining and regroup each evening.',
  },
  {
    id: 'kyoto',
    cohorts: ['retreat', 'friends'],
    seasonHint: 'Mar–May & Oct–Nov',
    budgetHint: 'Moderate',
    groupFitNote: 'Machiya townhouses, dawn temple walks, and quiet river paths—best for smaller reflective crews who value calm pacing.',
  },
  {
    id: 'chiang-mai',
    cohorts: ['nomad', 'retreat', 'offsite'],
    seasonHint: 'Nov–Feb',
    budgetHint: 'Value',
    groupFitNote: 'Nimman coworking density, group-friendly pool villas, and mountain coffee drives make multi-week nomad cohorts effortless.',
  },
  {
    id: 'ubud',
    cohorts: ['retreat', 'nomad', 'offsite'],
    seasonHint: 'May–Sep',
    budgetHint: 'Value',
    groupFitNote: 'Private four-to-six bedroom rice-terrace compounds with shared chefs and deep quiet for wellness or founder retreats.',
  },
  {
    id: 'seoul',
    cohorts: ['friends', 'offsite', 'nomad'],
    seasonHint: 'Apr–Jun & Sep–Nov',
    budgetHint: 'Moderate',
    groupFitNote: '24-hour neighborhood energy, ultra-fast fiber, and communal Korean BBQ tables naturally built for groups of four to six.',
  },
  {
    id: 'taipei',
    cohorts: ['nomad', 'friends', 'offsite'],
    seasonHint: 'Oct–Dec & Mar–May',
    budgetHint: 'Moderate',
    groupFitNote: 'Safe late-night transit, Beitou hot springs, and vibrant night markets that accommodate mixed dietary preferences easily.',
  },
  {
    id: 'mexico-city',
    cohorts: ['friends', 'offsite', 'nomad'],
    seasonHint: 'Feb–May & Oct–Nov',
    budgetHint: 'Moderate',
    groupFitNote: 'Americas-friendly timezone for remote calls, tree-lined Roma and Condesa flats, and standout shared-plate dining.',
  },
  {
    id: 'oaxaca',
    cohorts: ['friends', 'retreat', 'nomad'],
    seasonHint: 'Oct–Apr',
    budgetHint: 'Value',
    groupFitNote: 'Craft markets, mezcal palenque day trips, and sunlit courtyard homes ideal for creative cohorts and slow celebrations.',
  },
  {
    id: 'medellin',
    cohorts: ['nomad', 'friends', 'offsite'],
    seasonHint: 'Dec–Mar & Jul–Sep',
    budgetHint: 'Value',
    groupFitNote: 'Eternal-spring mountain climate, US Eastern timezone alignment, and terrace penthouses popular with remote builder squads.',
  },
  {
    id: 'buenos-aires',
    cohorts: ['friends', 'nomad', 'offsite'],
    seasonHint: 'Oct–Dec & Mar–May',
    budgetHint: 'Moderate',
    groupFitNote: 'Palermo lofts, late-night bookshops, and generous group dinners; pairs smoothly with US and European workday overlaps.',
  },
  {
    id: 'montreal',
    cohorts: ['friends', 'offsite', 'nomad'],
    seasonHint: 'May–Oct',
    budgetHint: 'Moderate',
    groupFitNote: 'Bilingual neighborhood flair, walkable Plateau cafés, and easy summer festivals without transatlantic jet lag for North Americans.',
  },
  {
    id: 'austin',
    cohorts: ['friends', 'offsite'],
    seasonHint: 'Mar–May & Oct–Nov',
    budgetHint: 'Premium',
    groupFitNote: 'Central US flight hub, Hill Country group houses, and live-music evenings suited for 3–5 day team offsites and reunions.',
  },
  {
    id: 'cape-town',
    cohorts: ['friends', 'nomad', 'retreat'],
    seasonHint: 'Nov–Mar',
    budgetHint: 'Value',
    groupFitNote: 'European timezone parity in northern winter, Atlantic coast villas, and Winelands day drives with dramatic mountain scale.',
  },
  {
    id: 'marrakech',
    cohorts: ['friends', 'retreat'],
    seasonHint: 'Mar–May & Oct–Nov',
    budgetHint: 'Value',
    groupFitNote: 'Private buyout riads for 4–6 guests with rooftop breakfasts and Atlas Mountain excursions at approachable group cost.',
  },
  {
    id: 'queenstown',
    cohorts: ['friends', 'retreat', 'offsite'],
    seasonHint: 'Nov–Mar & Jun–Aug',
    budgetHint: 'Premium',
    groupFitNote: 'Alpine lake chalets, Central Otago wineries, and shared outdoor adventures for high-energy reunion crews.',
  },
] as const;

export interface GroupTravelerDraft {
  id: string;
  label: string;
  color: string;
  birthInput: BirthInput;
}

export interface SampleGroupPreset {
  id: string;
  label: string;
  cohortTag: Exclude<GroupTripCohort, 'all'>;
  subtitle: string;
  travelers: readonly GroupTravelerDraft[];
}

/**
 * Deterministic public-archive & fixed UTC benchmark rosters for instant SSR
 * and zero-PII exploration across 3, 4, and 5 travelers.
 */
export const SAMPLE_GROUP_PRESETS: readonly SampleGroupPreset[] = [
  {
    id: 'friends-reunion',
    label: 'Friends Reunion (4 travelers)',
    cohortTag: 'friends',
    subtitle:
      'Four benchmark charts across Atlantic and Pacific timezones reconciled by floor-protected harmony scoring.',
    travelers: [
      {
        id: 'fr-1',
        label: 'Maya',
        color: TRAVELER_ORBIT_COLORS[0],
        birthInput: {
          birthDate: '1989-12-13',
          birthTime: '05:17',
          tz: 'America/New_York',
          lat: 40.3356,
          lon: -75.9269,
          city: 'Reading, PA',
          country: 'United States',
        },
      },
      {
        id: 'fr-2',
        label: 'Liam',
        color: TRAVELER_ORBIT_COLORS[1],
        birthInput: {
          birthDate: '1992-06-21',
          birthTime: '09:30',
          tz: 'Europe/London',
          lat: 51.5074,
          lon: -0.1278,
          city: 'London',
          country: 'United Kingdom',
        },
      },
      {
        id: 'fr-3',
        label: 'Sora',
        color: TRAVELER_ORBIT_COLORS[2],
        birthInput: {
          birthDate: '1994-10-14',
          birthTime: '18:15',
          tz: 'Asia/Tokyo',
          lat: 35.6762,
          lon: 139.6503,
          city: 'Tokyo',
          country: 'Japan',
        },
      },
      {
        id: 'fr-4',
        label: 'Elena',
        color: TRAVELER_ORBIT_COLORS[3],
        birthInput: {
          birthDate: '1991-03-08',
          birthTime: '13:45',
          tz: 'America/Los_Angeles',
          lat: 34.0522,
          lon: -118.2437,
          city: 'Los Angeles',
          country: 'United States',
        },
      },
    ],
  },
  {
    id: 'remote-offsite',
    label: 'Remote Team Offsite (3 travelers)',
    cohortTag: 'offsite',
    subtitle:
      'Three distributed teammates balancing Sun, Mercury, and Jupiter corridors without placing anyone on a heavy crucible meridian.',
    travelers: [
      {
        id: 'tm-1',
        label: 'Alex (Product)',
        color: TRAVELER_ORBIT_COLORS[0],
        birthInput: {
          birthDate: '1990-04-18',
          birthTime: '11:20',
          tz: 'America/New_York',
          lat: 40.7128,
          lon: -74.006,
          city: 'New York',
          country: 'United States',
        },
      },
      {
        id: 'tm-2',
        label: 'Priya (Design)',
        color: TRAVELER_ORBIT_COLORS[1],
        birthInput: {
          birthDate: '1993-08-08',
          birthTime: '06:45',
          tz: 'Europe/Paris',
          lat: 48.8566,
          lon: 2.3522,
          city: 'Paris',
          country: 'France',
        },
      },
      {
        id: 'tm-3',
        label: 'Devon (Eng)',
        color: TRAVELER_ORBIT_COLORS[2],
        birthInput: {
          birthDate: '1988-11-27',
          birthTime: '20:10',
          tz: 'America/Chicago',
          lat: 41.8781,
          lon: -87.6298,
          city: 'Chicago',
          country: 'United States',
        },
      },
    ],
  },
  {
    id: 'nomad-cohort',
    label: 'Nomad Coliving Cohort (5 travelers)',
    cohortTag: 'nomad',
    subtitle:
      'Five remote builders stress-testing multi-chart symmetry where even one outlier friction line can derail a month-long coliving stay.',
    travelers: [
      {
        id: 'nm-1',
        label: 'Kai',
        color: TRAVELER_ORBIT_COLORS[0],
        birthInput: {
          birthDate: '1995-01-19',
          birthTime: '07:50',
          tz: 'America/Los_Angeles',
          lat: 37.7749,
          lon: -122.4194,
          city: 'San Francisco',
          country: 'United States',
        },
      },
      {
        id: 'nm-2',
        label: 'Nora',
        color: TRAVELER_ORBIT_COLORS[1],
        birthInput: {
          birthDate: '1992-09-03',
          birthTime: '15:05',
          tz: 'Europe/London',
          lat: 51.5074,
          lon: -0.1278,
          city: 'London',
          country: 'United Kingdom',
        },
      },
      {
        id: 'nm-3',
        label: 'Mateo',
        color: TRAVELER_ORBIT_COLORS[2],
        birthInput: {
          birthDate: '1990-07-12',
          birthTime: '22:30',
          tz: 'America/Chicago',
          lat: 19.4326,
          lon: -99.1332,
          city: 'Mexico City',
          country: 'Mexico',
        },
      },
      {
        id: 'nm-4',
        label: 'Hana',
        color: TRAVELER_ORBIT_COLORS[3],
        birthInput: {
          birthDate: '1996-05-24',
          birthTime: '04:15',
          tz: 'Asia/Singapore',
          lat: 1.3521,
          lon: 103.8198,
          city: 'Singapore',
          country: 'Singapore',
        },
      },
      {
        id: 'nm-5',
        label: 'Lucas',
        color: TRAVELER_ORBIT_COLORS[4],
        birthInput: {
          birthDate: '1991-11-02',
          birthTime: '16:40',
          tz: 'Australia/Sydney',
          lat: -33.8688,
          lon: 151.2093,
          city: 'Sydney',
          country: 'Australia',
        },
      },
    ],
  },
] as const;

export interface GroupMemberCityRead {
  id: string;
  label: string;
  color: string;
  score: number;
  isCrucible: boolean;
  leadPlanet: Planet | null;
  leadAngle: Angle | null;
  leadKm: number | null;
  activeCount: number;
  frictionLine: LineInfluence | null;
  beneficLine: LineInfluence | null;
}

export interface GroupEchoPlanet {
  planet: Planet;
  travelerCount: number;
}

export interface GroupCityOverlapResult {
  city: CityLocation;
  harmonyScore: number;
  avgScore: number;
  minScore: number;
  maxScore: number;
  spread: number;
  balanceScore: number;
  activeMembersCount: number;
  memberReads: GroupMemberCityRead[];
  echoPlanets: GroupEchoPlanet[];
  beneficCount: number;
  frictionCount: number;
  isZeroFriction: boolean;
  dimensionAverages: DimensionScores;
}

const BENEFIC_GROUP_PLANETS = new Set<Planet>(['Venus', 'Jupiter', 'Sun', 'Mercury']);
const FRICTION_GROUP_PLANETS = new Set<Planet>(['Saturn', 'Mars', 'Pluto']);

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function scoreGroupDestinations(
  travelers: readonly GroupTravelerDraft[],
  cities: readonly CityLocation[],
  options: { zeroFrictionFirst?: boolean } = {},
): GroupCityOverlapResult[] {
  const { zeroFrictionFirst = true } = options;
  if (travelers.length < 2 || cities.length === 0) return [];

  const travelerScoreMaps: {
    draft: GroupTravelerDraft;
    byCity: Map<string, CityScoreResult>;
  }[] = [];

  for (const draft of travelers.slice(0, 6)) {
    const { lines } = computeChartFromBirthInput(draft.birthInput);
    const scored = scoreCities(lines, cities as CityLocation[]);
    const byCity = new Map<string, CityScoreResult>();
    for (const item of scored) {
      byCity.set(item.city.id, item);
    }
    travelerScoreMaps.push({ draft, byCity });
  }

  if (travelerScoreMaps.length < 2) return [];

  const results: GroupCityOverlapResult[] = [];

  for (const city of cities) {
    const memberReads: GroupMemberCityRead[] = [];
    const planetMemberSets = new Map<Planet, Set<string>>();

    let sumOverall = 0;
    let minScore = 100;
    let maxScore = 0;
    let beneficCount = 0;
    let frictionCount = 0;
    let floorPenalty = 0;
    let activeMembersCount = 0;

    const dimSums: DimensionScores = {
      Career: 0,
      Love: 0,
      Wealth: 0,
      Peace: 0,
      Nomad: 0,
    };

    for (const { draft, byCity } of travelerScoreMaps) {
      const res = byCity.get(city.id);
      if (!res) continue;

      const score = res.overallScore;
      const isCrucible = Boolean(res.isCrucible);
      sumOverall += score;
      if (score < minScore) minScore = score;
      if (score > maxScore) maxScore = score;

      dimSums.Career += res.scores.Career;
      dimSums.Love += res.scores.Love;
      dimSums.Wealth += res.scores.Wealth;
      dimSums.Peace += res.scores.Peace;
      dimSums.Nomad += res.scores.Nomad;

      const activeInfluences = res.influences.filter((inf) => inf.distanceKm <= ORB_MAX_KM);
      if (activeInfluences.length > 0) {
        activeMembersCount += 1;
        for (const inf of activeInfluences) {
          let set = planetMemberSets.get(inf.planet);
          if (!set) {
            set = new Set<string>();
            planetMemberSets.set(inf.planet, set);
          }
          set.add(draft.id);
        }
      }

      const beneficLine =
        activeInfluences.find((inf) => BENEFIC_GROUP_PLANETS.has(inf.planet)) ?? null;
      if (beneficLine) beneficCount += 1;

      const frictionLine =
        activeInfluences.find(
          (inf) =>
            FRICTION_GROUP_PLANETS.has(inf.planet) &&
            (inf.distanceKm <= 220 || isCrucible),
        ) ?? null;

      if (frictionLine) {
        frictionCount += 1;
        if (isCrucible || frictionLine.distanceKm <= 105) {
          floorPenalty += 14;
        } else {
          floorPenalty += 6;
        }
      } else if (score < 42) {
        floorPenalty += 9;
      }

      const lead = activeInfluences[0] ?? res.closestLine;
      memberReads.push({
        id: draft.id,
        label: draft.label,
        color: draft.color,
        score,
        isCrucible,
        leadPlanet: lead ? lead.planet : null,
        leadAngle: lead ? lead.angle : null,
        leadKm: lead ? Math.round(lead.distanceKm) : null,
        activeCount: activeInfluences.length,
        frictionLine,
        beneficLine,
      });
    }

    const n = memberReads.length;
    if (n < 2) continue;

    const avgRaw = sumOverall / n;
    const spread = maxScore - minScore;
    const balanceScore = Math.round(clamp(100 - spread * 1.45, 0, 100));

    const echoPlanets: GroupEchoPlanet[] = [];
    for (const [planet, ids] of planetMemberSets.entries()) {
      if (ids.size >= 2) {
        echoPlanets.push({ planet, travelerCount: ids.size });
      }
    }
    echoPlanets.sort((a, b) => b.travelerCount - a.travelerCount || a.planet.localeCompare(b.planet));

    const hasHarmoniousEcho = echoPlanets.some((e) => !FRICTION_GROUP_PLANETS.has(e.planet));
    const overlapBonus = Math.min(12, beneficCount * 3) + (hasHarmoniousEcho ? 3 : 0);
    const harmonyScore = Math.round(
      clamp(
        0.55 * avgRaw + 0.3 * minScore + 0.15 * balanceScore + overlapBonus - floorPenalty,
        0,
        100,
      ),
    );

    results.push({
      city,
      harmonyScore,
      avgScore: Math.round(avgRaw),
      minScore,
      maxScore,
      spread,
      balanceScore,
      activeMembersCount,
      memberReads,
      echoPlanets,
      beneficCount,
      frictionCount,
      isZeroFriction: frictionCount === 0,
      dimensionAverages: {
        Career: Math.round(dimSums.Career / n),
        Love: Math.round(dimSums.Love / n),
        Wealth: Math.round(dimSums.Wealth / n),
        Peace: Math.round(dimSums.Peace / n),
        Nomad: Math.round(dimSums.Nomad / n),
      },
    });
  }

  results.sort((a, b) => {
    if (zeroFrictionFirst && a.isZeroFriction !== b.isZeroFriction) {
      return a.isZeroFriction ? -1 : 1;
    }
    return (
      b.harmonyScore - a.harmonyScore ||
      b.minScore - a.minScore ||
      b.echoPlanets.length - a.echoPlanets.length ||
      a.city.name.localeCompare(b.city.name)
    );
  });

  return results;
}

/**
 * Encodes a 2–6 traveler roster into the client-only `#trip=` URL fragment
 * accepted directly by MapYourStars' 3D Globe Group Trip Studio.
 */
export function buildGroupTripShareUrl(
  travelers: readonly GroupTravelerDraft[],
  options?: { title?: string; initialsOnly?: boolean; origin?: string },
): string {
  const origin = options?.origin ?? 'https://mapyourstars.com';
  const toLabel = (raw: string): string => {
    const clean = raw.trim() || 'Traveler';
    if (!options?.initialsOnly) return clean.slice(0, 28);
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  };

  const payload = {
    v: 5,
    title: options?.title?.trim() ? options.title.trim().slice(0, 60) : undefined,
    selfFill: true,
    p: travelers.slice(0, 6).map((t) => ({
      l: toLabel(t.label),
      d: t.birthInput.birthDate,
      t: t.birthInput.birthTime,
      z: t.birthInput.tz,
      la: t.birthInput.lat,
      lo: t.birthInput.lon,
      c: options?.initialsOnly ? undefined : t.birthInput.city,
    })),
  };

  const json = JSON.stringify(payload);
  let encoded: string;
  if (typeof Buffer !== 'undefined') {
    encoded = Buffer.from(json, 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  } else {
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    encoded = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  return `${origin}/#trip=${encoded}`;
}

export interface GroupCohortBlueprint {
  id: Exclude<GroupTripCohort, 'all'>;
  headline: string;
  leadPlanet: Planet;
  leadAngle: Angle;
  vibeTag: string;
  summary: string;
  lineChecks: readonly { label: string; detail: string }[];
  watchOut: string;
  globeHref: string;
  guideHref: string;
}

export const GROUP_COHORT_BLUEPRINTS: readonly GroupCohortBlueprint[] = [
  {
    id: 'friends',
    headline: 'Friends Getaway & Milestone Reunion',
    leadPlanet: 'Jupiter',
    leadAngle: 'ASC',
    vibeTag: 'Shared momentum',
    summary:
      'Group reunions thrive when laughter, generous hospitality, and spontaneous detours come easily. Prioritize cities where at least half the group catches a Jupiter, Venus, or Sun corridor while nobody sits inside a tight Saturn or Mars orb.',
    lineChecks: [
      {
        label: 'Jupiter ASC / DSC',
        detail: 'Buoyant group morale, easy table reservations, and big-horizon optimism across mixed personalities.',
      },
      {
        label: 'Venus DSC / ASC',
        detail: 'Warm aesthetics, memorable dinners, and smooth social chemistry without forced itinerary pressure.',
      },
      {
        label: 'Sun DSC',
        detail: 'Celebratory warmth and shared pride—especially strong for 30th birthdays, bachelorette escapes, or annual crew trips.',
      },
    ],
    watchOut:
      'A single traveler sitting within 120 km of Mars IC or Saturn ASC often ends up feeling drained or irritable by Day 3; check the Floor score before voting.',
    globeHref: '/?planet=Jupiter&angle=ASC',
    guideHref: '/lines/jupiter-line/',
  },
  {
    id: 'offsite',
    headline: 'Remote Team Offsite & Founder Sprint',
    leadPlanet: 'Mercury',
    leadAngle: 'MC',
    vibeTag: 'Clarity & shipping',
    summary:
      'Company retreats fail when the city is either too sleepy to ship or so intense that workshops turn tense. Blend Mercury MC/ASC dialogue clarity with Sun MC confidence and Jupiter expansion so strategy sessions stay constructive.',
    lineChecks: [
      {
        label: 'Mercury MC / ASC',
        detail: 'Fast whiteboard synthesis, crisp workshops, and effortless hallway conversations across engineering, design, and product.',
      },
      {
        label: 'Sun MC',
        detail: 'Clear leadership alignment and high daytime energy for flagship product planning or annual kickoffs.',
      },
      {
        label: 'Jupiter MC',
        detail: 'Big-picture roadmap ambition and generous cross-functional collaboration.',
      },
    ],
    watchOut:
      'Avoid Pluto DSC or tight Mars MC clusters for a team still building trust—they amplify candid debate into turf friction if recovery time is skipped.',
    globeHref: '/?planet=Mercury&angle=MC',
    guideHref: '/lines/mercury-line/',
  },
  {
    id: 'nomad',
    headline: 'Digital Nomad Coliving & Slow Travel Cohort',
    leadPlanet: 'Venus',
    leadAngle: 'DSC',
    vibeTag: '30-day livability',
    summary:
      'Staying 3 to 8 weeks with friends magnifies daily routines: call overlaps, sleep quality, and kitchen rhythm. Pair Moon IC or Venus IC domestic ease with Jupiter or Mercury work corridors so everyone can both focus and exhale.',
    lineChecks: [
      {
        label: 'Moon IC & Venus IC',
        detail: 'Calm shared-house cadence, restorative sleep, and easy neighborhood rituals after laptop hours.',
      },
      {
        label: 'Jupiter ASC + Nomad score',
        detail: 'Welcoming local scenes, meetup serendipity, and smooth cross-border logistics across a multi-week stay.',
      },
      {
        label: 'Zero-Friction Floor check',
        detail: 'Multi-week leases magnify subtle Saturn or Pluto heaviness; insist on a clean floor across every housemate.',
      },
    ],
    watchOut:
      'Pair celestial scores with timezone reality—check winter and summer team call hours on our Digital Nomads workday comparator before signing a shared lease.',
    globeHref: '/?planet=Venus&angle=DSC',
    guideHref: '/for-digital-nomads/',
  },
] as const;

export interface GroupTripFaqItem {
  question: string;
  answer: string;
}

export const GROUP_TRIP_FAQS: readonly GroupTripFaqItem[] = [
  {
    question: 'How does a group astrocartography trip planner score destinations for 2 to 6 travelers?',
    answer:
      'MapYourStars computes all 48 planetary lines independently for each traveler in your browser using deterministic VSOP87 astronomy, scores each destination individually, and combines the crew with a floor-protected harmony formula: 55% group mean + 30% lowest traveler score (the group floor) + 15% balance symmetry + benefic overlap and Echo Planet bonuses, minus penalties for tight Saturn, Mars, or Pluto friction hits.',
  },
  {
    question: 'Why shouldn’t a friend group or team just average everyone’s individual city scores?',
    answer:
      'A plain average hides lopsided misery. If three friends score 85 in a city while the fourth friend lands directly on a 38-point Saturn or Pluto crucible line, the average still reads a misleading 73. Weighting 30% on the lowest individual score and sorting zero-friction destinations first surfaces cities where every traveler has a supportive stay.',
  },
  {
    question: 'What are Echo Planets in a group astrocartography map?',
    answer:
      'Echo Planets occur when two or more travelers in your roster activate the exact same celestial body—such as Jupiter, Venus, or Mercury—within the 350 km raised-cosine orb of the same destination. Those shared planetary corridors create unmistakable group themes for reunions, creative sprints, or coliving months.',
  },
  {
    question: 'Which planetary lines work best for a friends getaway versus a remote team offsite?',
    answer:
      'Friends getaways and reunions favor Jupiter ASC/DSC (buoyant adventure), Venus DSC/ASC (effortless aesthetics and dining), and Sun DSC (celebratory warmth). Remote team offsites benefit from Mercury MC/ASC (clear dialogue and ideation), Sun MC (aligned leadership), and Jupiter MC (broad strategic scope) paired with calm Moon or Venus corridors for evening decompression.',
  },
  {
    question: 'How do private #trip= invite links and the AI 3-City Dossier protect everyone’s birth data?',
    answer:
      'All planetary geometry and group overlap scores execute 100% locally in your browser. When you generate a #trip= invite link, the roster sits strictly inside the client-side URL hash fragment—browsers never send hash fragments to application servers—and you can toggle Initials Only to omit full names and birth cities. When you preview the AI 3-City Dossier, only anonymized city names, scores, and line labels are summarized.',
  },
  {
    question: 'Is the group astrocartography trip planner free, or do we need a subscription?',
    answer:
      'There is no subscription. Exploring the 3D globe, all 48 planetary lines, the interactive 2–6 traveler group overlap scorer, city comparisons, and your Chapter I monograph preview are free forever. Optional print-ready 30-page PDF editions are strictly one-time commissions: $19 Personal PDF City Dossier, $29 Couples Edition, or $49 Circle 5-Pack for full 6-person 291-city group planning and gifting (pre-tax subtotal, 14-day refund terms).',
  },
] as const;
