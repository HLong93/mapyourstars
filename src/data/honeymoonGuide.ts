import type { Angle, BirthInput, Planet } from '../engine/types';

export const HONEYMOON_PATH = '/honeymoon-astrocartography';
export const HONEYMOON_LASTMOD = '2027-01-02';
export const HONEYMOON_TITLE =
  'Honeymoon Astrocartography: Venus, Jupiter & Sun City Guide | MapYourStars';
export const HONEYMOON_HEADLINE =
  'Honeymoon Astrocartography: Choosing a Romantic City by Venus, Jupiter & Sun Lines';
export const HONEYMOON_DESCRIPTION =
  'Plan a romantic honeymoon with Venus, Jupiter, and Sun lines. Compare shared couple cities, inspect kilometer distances, and preview your AI travel dossier.';

export type HoneymoonMood = 'all' | 'venus' | 'jupiter' | 'sun' | 'sanctuary';
export type HoneymoonSetting = 'all' | 'coastal' | 'heritage';

export interface HoneymoonDestinationSpec {
  id: string;
  setting: Exclude<HoneymoonSetting, 'all'>;
  moodTags: readonly Exclude<HoneymoonMood, 'all'>[];
  seasonHint: string;
  paceNote: string;
}

export const HONEYMOON_DESTINATIONS: readonly HoneymoonDestinationSpec[] = [
  {
    id: 'santorini',
    setting: 'coastal',
    moodTags: ['venus', 'sun'],
    seasonHint: 'May–Jun & Sep–Oct',
    paceNote: 'Caldera sunset walks and slow terrace dinners; reserve quiet villages outside cruise-ship peak hours.',
  },
  {
    id: 'florence',
    setting: 'heritage',
    moodTags: ['venus', 'jupiter'],
    seasonHint: 'Apr–Jun & Sep–Oct',
    paceNote: 'Art galleries at dawn and Tuscan hill day-trips; keep late afternoons unscheduled for lingering aperitifs.',
  },
  {
    id: 'venice',
    setting: 'coastal',
    moodTags: ['venus', 'sanctuary'],
    seasonHint: 'Apr–May & Oct–Nov',
    paceNote: 'Early-morning lagoon strolls and canal ferries; stay in Dorsoduro or Cannaregio for serene evenings.',
  },
  {
    id: 'paris',
    setting: 'heritage',
    moodTags: ['venus', 'sun'],
    seasonHint: 'May–Jun & Sep–Oct',
    paceNote: 'Left Bank bookshops, late bistro tables, and riverside dusk walks; pace museums to one highlight per day.',
  },
  {
    id: 'nice',
    setting: 'coastal',
    moodTags: ['sun', 'venus'],
    seasonHint: 'May–Jun & Sep',
    paceNote: 'Riviera rail hops from Villefranche to Menton paired with bright morning markets and sea swims.',
  },
  {
    id: 'kyoto',
    setting: 'heritage',
    moodTags: ['sanctuary', 'venus'],
    seasonHint: 'Mar–May & Oct–Nov',
    paceNote: 'Cedar temple gardens, ryokan kaiseki dinners, and lantern alleys; ideal when both charts welcome quiet intimacy.',
  },
  {
    id: 'ubud',
    setting: 'heritage',
    moodTags: ['sanctuary', 'venus'],
    seasonHint: 'May–Sep',
    paceNote: 'Emerald rice-terrace villas, open-air spas, and unhurried mornings; best when you want nervous-system decompression.',
  },
  {
    id: 'papeete',
    setting: 'coastal',
    moodTags: ['jupiter', 'sanctuary'],
    seasonHint: 'May–Oct',
    paceNote: 'Gateway to Moorea and Society Islands lagoons; long-haul travel rewards a generous ten-day horizon.',
  },
  {
    id: 'honolulu',
    setting: 'coastal',
    moodTags: ['sun', 'jupiter'],
    seasonHint: 'Apr–May & Sep–Nov',
    paceNote: 'Warm trade winds, volcanic ridgelines, and golden Pacific evenings; blend Waikiki dining with quieter North Shore days.',
  },
  {
    id: 'lisbon',
    setting: 'coastal',
    moodTags: ['sun', 'jupiter'],
    seasonHint: 'May–Jun & Sep–Oct',
    paceNote: 'Golden miradouro light, tram-lined hills, and coastal trains to Sintra and Cascais without rushed logistics.',
  },
  {
    id: 'dubrovnik',
    setting: 'coastal',
    moodTags: ['sun', 'venus'],
    seasonHint: 'May–Jun & Sep',
    paceNote: 'Limestone ramparts and Adriatic boat crossings to Lokrum and Elaphiti islands; visit outside July–August crowds.',
  },
  {
    id: 'queenstown',
    setting: 'heritage',
    moodTags: ['jupiter', 'sun'],
    seasonHint: 'Nov–Mar & Jun–Aug',
    paceNote: 'Alpine lake vistas, Central Otago vineyards, and Milford Sound flights for couples craving expansive scenery.',
  },
  {
    id: 'marrakech',
    setting: 'heritage',
    moodTags: ['venus', 'jupiter'],
    seasonHint: 'Mar–May & Oct–Nov',
    paceNote: 'Courtyard riads, Atlas Mountain sunsets, and fragrant spice markets; balance medina energy with tranquil pool afternoons.',
  },
  {
    id: 'cape-town',
    setting: 'coastal',
    moodTags: ['jupiter', 'sun'],
    seasonHint: 'Nov–Mar',
    paceNote: 'Dramatic coastal drives, Stellenbosch wine estates, and Table Mountain light—grand scale with crisp ocean air.',
  },
  {
    id: 'zanzibar',
    setting: 'coastal',
    moodTags: ['sanctuary', 'jupiter'],
    seasonHint: 'Jun–Oct & Jan–Feb',
    paceNote: 'Coral reefs, spice farms, and dhow sails at twilight; pairs naturally after an East African wildlife itinerary.',
  },
  {
    id: 'funchal',
    setting: 'coastal',
    moodTags: ['sanctuary', 'sun'],
    seasonHint: 'Apr–Nov',
    paceNote: 'Eternal spring botanical gardens, cliffside ocean pools, and Madeira wine terraces with gentle Atlantic pace.',
  },
  {
    id: 'palma',
    setting: 'coastal',
    moodTags: ['venus', 'sun'],
    seasonHint: 'May–Jun & Sep–Oct',
    paceNote: 'Sandstone old town paired with Tramuntana cove villages like Deià and Sóller within forty minutes.',
  },
  {
    id: 'tulum',
    setting: 'coastal',
    moodTags: ['venus', 'sanctuary'],
    seasonHint: 'Nov–Apr',
    paceNote: 'Cenote swims, Caribbean breeze, and candlelit coastal tables; pick a quieter eco-sanctuary away from highway traffic.',
  },
  {
    id: 'koh-samui',
    setting: 'coastal',
    moodTags: ['sanctuary', 'venus'],
    seasonHint: 'Jan–Apr & Jul–Aug',
    paceNote: 'Warm Gulf waters, hillside ocean pavilions, and sunset longtail charters suited for effortless post-wedding rest.',
  },
  {
    id: 'reykjavik',
    setting: 'coastal',
    moodTags: ['jupiter', 'sanctuary'],
    seasonHint: 'Jun–Aug & Sep–Mar',
    paceNote: 'Geothermal lagoons, midnight sun or aurora skies, and dramatic volcanic coastlines for unconventional honeymoons.',
  },
] as const;

export interface HoneymoonLineArchetype {
  planet: Planet;
  primaryAngles: readonly Angle[];
  headline: string;
  vibeTag: string;
  atmosphere: string;
  angleNuance: { angle: Angle; label: string; reading: string }[];
  idealFor: string;
  watchOut: string;
  globeHref: string;
  guideHref: string;
}

export const HONEYMOON_LINE_ARCHETYPES: readonly HoneymoonLineArchetype[] = [
  {
    planet: 'Venus',
    primaryAngles: ['DSC', 'ASC', 'IC'],
    headline: 'Venus Lines — Effortless Romance, Beauty & Culinary Pleasure',
    vibeTag: 'Magnetic tenderness',
    atmosphere:
      'Venus corridors soften everyday friction and heighten sensory delight: architecture, music, food, and unforced affection flow together without an overstuffed itinerary.',
    angleNuance: [
      {
        angle: 'DSC',
        label: 'Venus DSC (Setting Horizon)',
        reading:
          'Classic couple magnetism—warm hospitality, easy eye contact across candlelit tables, and strong mutual appreciation.',
      },
      {
        angle: 'ASC',
        label: 'Venus ASC (Rising Horizon)',
        reading:
          'Graceful personal ease and photogenic poise; both partners tend to feel radiant, unhurried, and warmly welcomed by locals.',
      },
      {
        angle: 'IC',
        label: 'Venus IC (Lower Meridian)',
        reading:
          'Private villa cocooning—lingering breakfasts, lush courtyards, and sweet domestic intimacy away from crowds.',
      },
    ],
    idealFor: 'Slow European heritage cities, coastal terrace retreats, wine valleys, and boutique riads.',
    watchOut:
      'Sweet comfort can turn into overspending or scheduling too little variety if one partner craves outdoor adventure.',
    globeHref: '/?planet=Venus&angle=DSC',
    guideHref: '/lines/venus-line/',
  },
  {
    planet: 'Jupiter',
    primaryAngles: ['ASC', 'DSC', 'IC'],
    headline: 'Jupiter Lines — Grand Horizons, Serendipity & Generous Adventure',
    vibeTag: 'Expansive abundance',
    atmosphere:
      'Jupiter widens the frame of a honeymoon. Flights feel smoother, rooms feel brighter, strangers are generous, and shared curiosity turns a week abroad into a lifelong story.',
    angleNuance: [
      {
        angle: 'ASC',
        label: 'Jupiter ASC (Rising Horizon)',
        reading:
          'Buoyant optimism and open-road momentum—great for island hopping, scenic drives, and trying bold new cuisines.',
      },
      {
        angle: 'DSC',
        label: 'Jupiter DSC (Setting Horizon)',
        reading:
          'Generosity and laughter between partners; turns shared exploration into big-picture visioning for your next decade together.',
      },
      {
        angle: 'MC',
        label: 'Jupiter MC (Upper Meridian)',
        reading:
          'Celebratory visibility and landmark moments—fits once-in-a-lifetime flagship destinations and grand cultural capitals.',
      },
    ],
    idealFor: 'Long-haul islands, South Pacific lagoons, Cape Town wine country, Queenstown peaks, and grand tours.',
    watchOut:
      'Over-packing too many flights into ten days—leave buffer mornings so exuberance does not become jet-lag fatigue.',
    globeHref: '/?planet=Jupiter&angle=ASC',
    guideHref: '/lines/jupiter-line/',
  },
  {
    planet: 'Sun',
    primaryAngles: ['DSC', 'ASC', 'IC'],
    headline: 'Sun Lines — Golden Vitality, Celebration & Shared Radiance',
    vibeTag: 'Warm celebration',
    atmosphere:
      'Sun corridors amplify warmth, confidence, and ceremonial joy. Days feel luminous and memorable—especially when you want a honeymoon that celebrates stepping boldly into marriage.',
    angleNuance: [
      {
        angle: 'DSC',
        label: 'Sun DSC (Setting Horizon)',
        reading:
          'Mutual admiration and playful pride in one another; brings lively warmth to dinners, coastal walks, and shared milestones.',
      },
      {
        angle: 'ASC',
        label: 'Sun ASC (Rising Horizon)',
        reading:
          'High physical vitality and luminous mood—ideal for sunlit beaches, sailing days, and sunrise viewpoints.',
      },
      {
        angle: 'IC',
        label: 'Sun IC (Lower Meridian)',
        reading:
          'Restorative private sunlight—recharge deeply in a sunlit garden suite without feeling watched by busy streets.',
      },
    ],
    idealFor: 'Sun-drenched Mediterranean coastlines, Riviera rail trips, Honolulu beaches, and festive summer escapes.',
    watchOut:
      'On a tight Sun MC line, nonstop bustling social scenes can feel bright to the point of tiring; pair lively days with quiet suites.',
    globeHref: '/?planet=Sun&angle=DSC',
    guideHref: '/lines/sun-line/',
  },
] as const;

export interface SampleCouplePair {
  id: string;
  label: string;
  subtitle: string;
  partnerALabel: string;
  partnerBLabel: string;
  partnerA: BirthInput;
  partnerB: BirthInput;
}

/**
 * Public-archive and fixed UTC benchmark pairs for deterministic SSR & instant
 * interactive exploration without collecting visitor data.
 */
export const SAMPLE_COUPLE_PAIRS: readonly SampleCouplePair[] = [
  {
    id: 'archive-harmony',
    label: 'Archive Pair A · Coastal & Heritage Blend',
    subtitle: 'Public Rodden AA specimen pair demonstrating balanced Venus, Sun, and Jupiter overlaps.',
    partnerALabel: 'Partner A (1989 Dec · Reading)',
    partnerBLabel: 'Partner B (1961 Jul · Sandringham)',
    partnerA: {
      birthDate: '1989-12-13',
      birthTime: '05:17',
      tz: 'America/New_York',
      lat: 40.3356,
      lon: -75.9269,
      city: 'Reading, PA',
      country: 'United States',
    },
    partnerB: {
      birthDate: '1961-07-01',
      birthTime: '19:45',
      tz: 'Europe/London',
      lat: 52.8297,
      lon: 0.515,
      city: 'Sandringham',
      country: 'United Kingdom',
    },
  },
  {
    id: 'solstice-duo',
    label: 'Benchmark Pair B · Sunlit Mediterranean Duo',
    subtitle: 'Fixed reference pair (1992 Jun & 1994 Oct UTC) illustrating divergent meridians reconciled by balance scoring.',
    partnerALabel: 'Partner A (1992 Jun · UTC)',
    partnerBLabel: 'Partner B (1994 Oct · UTC)',
    partnerA: {
      birthDate: '1992-06-21',
      birthTime: '09:30',
      tz: 'UTC',
      lat: 51.5074,
      lon: -0.1278,
      city: 'London',
      country: 'United Kingdom',
    },
    partnerB: {
      birthDate: '1994-10-14',
      birthTime: '18:15',
      tz: 'UTC',
      lat: 40.7128,
      lon: -74.006,
      city: 'New York',
      country: 'United States',
    },
  },
  {
    id: 'equinox-sanctuary',
    label: 'Benchmark Pair C · Island & Sanctuary Seekers',
    subtitle: 'Fixed reference pair (1990 Mar & 1993 Aug UTC) highlighting calm Moon/Venus corridors vs. crucible friction.',
    partnerALabel: 'Partner A (1990 Mar · UTC)',
    partnerBLabel: 'Partner B (1993 Aug · UTC)',
    partnerA: {
      birthDate: '1990-03-20',
      birthTime: '14:20',
      tz: 'UTC',
      lat: 35.6762,
      lon: 139.6503,
      city: 'Tokyo',
      country: 'Japan',
    },
    partnerB: {
      birthDate: '1993-08-08',
      birthTime: '06:45',
      tz: 'UTC',
      lat: -33.8688,
      lon: 151.2093,
      city: 'Sydney',
      country: 'Australia',
    },
  },
] as const;

export const COMMON_TIMEZONES: readonly { tz: string; label: string }[] = [
  { tz: 'UTC', label: 'UTC (Coordinated Universal Time)' },
  { tz: 'America/New_York', label: 'New York / Toronto (Eastern)' },
  { tz: 'America/Chicago', label: 'Chicago / Mexico City (Central)' },
  { tz: 'America/Los_Angeles', label: 'Los Angeles / Vancouver (Pacific)' },
  { tz: 'Europe/London', label: 'London / Dublin (UK)' },
  { tz: 'Europe/Paris', label: 'Paris / Rome / Berlin (CET)' },
  { tz: 'Asia/Dubai', label: 'Dubai (Gulf)' },
  { tz: 'Asia/Singapore', label: 'Singapore / Hong Kong / Taipei' },
  { tz: 'Asia/Tokyo', label: 'Tokyo / Seoul (JST/KST)' },
  { tz: 'Australia/Sydney', label: 'Sydney / Melbourne (AET)' },
] as const;

export interface HoneymoonFaqItem {
  question: string;
  answer: string;
}

export const HONEYMOON_FAQS: readonly HoneymoonFaqItem[] = [
  {
    question: 'Which astrocartography lines are best for a honeymoon?',
    answer:
      'Venus DSC, Venus ASC, Venus IC, Jupiter ASC, Jupiter DSC, and Sun DSC are the classic honeymoon corridors. Venus emphasizes aesthetic charm, culinary pleasure, and romantic warmth; Jupiter brings expansive adventure, smooth travel luck, and big-horizon optimism; Sun lines highlight shared radiance and celebration. Moon IC is also beloved by newlyweds who want deep post-wedding rest.',
  },
  {
    question: 'How do couples choose one honeymoon city when their lines do not overlap?',
    answer:
      'Very few couples share an identical Venus line in the exact same city. Instead of picking one partner’s peak city while leaving the other on a tiring Saturn or Mars line, MapYourStars uses a balance-weighted blend (70% mean score + 30% minimum score + mutual intersection bonus) so both partners land in a supportive corridor—for instance, Partner A’s Venus DSC paired with Partner B’s Jupiter or Sun orb.',
  },
  {
    question: 'Should newlyweds avoid Saturn, Mars, or Pluto lines on a honeymoon?',
    answer:
      'Generally yes for a short restorative honeymoon, especially inside 260 km when there is no strong Venus, Jupiter, or Moon buffer nearby. Saturn lines can feel austere or schedule-heavy, Mars lines can amplify impatience after wedding exhaustion, and Pluto lines stir deep emotional intensity. Checking both partners’ Crucible Caution flags helps keep a celebratory trip feeling light.',
  },
  {
    question: 'How close to a Venus or Jupiter line does a honeymoon destination need to be?',
    answer:
      'MapYourStars applies a deterministic 350 km raised-cosine orb weight: 100% directly on the line, 50% at 175 km, and 0% beyond 350 km. You do not need to sit at 0 km—many couples love destinations 80–220 km from a Venus or Jupiter line where the theme stays palpable without feeling overwhelming.',
  },
  {
    question: 'How does the AI 3-City Travel & Relocation Dossier protect our birth privacy?',
    answer:
      'All planetary geometry, line distances, and couple balance scores run 100% locally in your browser using deterministic VSOP87 equations. When you preview the AI 3-City Dossier, only anonymized city names, scores, and line labels are summarized—your birth dates, birth times, birthplaces, and personal names are never uploaded or stored.',
  },
  {
    question: 'Is MapYourStars free for honeymoon planning, or is there a subscription?',
    answer:
      'There is no subscription. The interactive 3D globe, all 48 planetary lines, Couples Together Mode, two-city comparisons, and your Chapter I monograph preview are free forever. If you want a keepsake 30-page print-ready PDF city dossier (20 Power Sanctuaries, 10 Crucible Avoidance Zones, and 2026–2027 transits), it is a one-time $19 Personal edition or $29 Couples edition (pre-tax subtotal, 14-day refund terms).',
  },
] as const;
