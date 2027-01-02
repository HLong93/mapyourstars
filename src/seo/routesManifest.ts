import type { Planet } from '../engine/types';
import { comparison } from './astroComparison';
import { astroSeekComparison } from './astroSeekComparison';
import { ANGLE_ROUTES, type AngleRoute } from '../data/angleRoutes';
import { CITY_GUIDES, type CityGuide } from '../data/cityGuides';
import { SCENARIO_ROUTES, type ScenarioRoute } from '../data/scenarioRoutes';
import { SCENARIO_GUIDES } from '../data/scenarioGuides';
import { ANGLE_GUIDES } from '../data/angleGuides';
import {
  ANGLES_EXPLAINED_DESCRIPTION,
  ANGLES_EXPLAINED_FAQS,
  ANGLES_EXPLAINED_HEADLINE,
  ANGLES_EXPLAINED_LASTMOD,
  ANGLES_EXPLAINED_PATH,
  ANGLES_EXPLAINED_TITLE,
} from '../data/anglesExplained';
import {
  HONEYMOON_DESCRIPTION,
  HONEYMOON_FAQS,
  HONEYMOON_HEADLINE,
  HONEYMOON_LASTMOD,
  HONEYMOON_PATH,
  HONEYMOON_TITLE,
} from '../data/honeymoonGuide';
import {
  GROUP_TRIP_DESCRIPTION,
  GROUP_TRIP_FAQS,
  GROUP_TRIP_HEADLINE,
  GROUP_TRIP_LASTMOD,
  GROUP_TRIP_PATH,
  GROUP_TRIP_TITLE,
} from '../data/groupTripPlanner';
import { CELEBRITY_PRESETS } from '../data/celebrityPresets';
import { CITY_PAIRS, type CityPairSlug } from '../data/cityPairs';
import { PLANET_COLORS } from '../data/interpretations';
import { HELP_ARTICLES, NOMAD_FAQS } from '../data/readingFaqs';
import { localizedHomes } from '../data/localizedHomes';
import { LOCALIZED_SUBPAGE_COPY } from '../data/localizedSubpages';
import {
  HOMES,
  LOCALIZED_SUBPAGES,
  LOCALIZED_SUBPAGE_CLUSTERS,
  TRANSLATIONS,
  htmlLangFor,
  ogLocaleAlternateFor,
  ogLocaleFor,
  type HomeLanguage,
  type LocalizedSubpageEntry,
} from './homeLocales';

export const SITE_ORIGIN = 'https://mapyourstars.com';
export const SITE_NAME = 'MapYourStars';
export const SITE_LASTMOD = '2026-04-15';
const GUIDE_MODIFIED = '2026-12-29';
const METHOD_MODIFIED = '2026-12-30';
const SEO_REFRESH_LASTMOD = '2027-01-02';
const REFRESHED_PLANETS = new Set<Planet>([
  'Sun',
  'Mercury',
  'Venus',
  'Jupiter',
  'Saturn',
  'Pluto',
  'Chiron',
]);
const METHOD_DESCRIPTION =
  'Follow a birth time through VSOP87 planetary calculations, sidereal time and spherical distance, then see where symbolic city scores begin.';

export type PlanetSlug =
  | 'sun-line'
  | 'moon-line'
  | 'mercury-line'
  | 'venus-line'
  | 'mars-line'
  | 'jupiter-line'
  | 'saturn-line'
  | 'uranus-line'
  | 'neptune-line'
  | 'pluto-line'
  | 'chiron-line'
  | 'north-node-line';

export type ToolSlug =
  | 'relocation-chart-calculator'
  | 'birthday-solar-return-map'
  | 'astrocartography-for-love'
  | 'couples-astrocartography'
  | 'best-places-to-live-astrology'
  | 'compare-cities';

export type CelebritySlug =
  | 'taylor-swift'
  | 'albert-einstein'
  | 'princess-diana'
  | 'frida-kahlo';

export type RouteKind =
  | 'home'
  | 'localized-subpage'
  | 'lines-hub'
  | 'planet-line'
  | 'city-guide'
  | 'scenario-guide'
  | 'angle-guide'
  | 'tool-landing'
  | 'city-pair'
  | 'celebrities-hub'
  | 'celebrity-story'
  | 'how-to-read'
  | 'angles-explained'
  | 'honeymoon-guide'
  | 'group-trip-planner'
  | 'comparison'
  | 'astro-seek-comparison'
  | 'sample-report'
  | 'methodology'
  | 'help'
  | 'for-digital-nomads';

export interface FaqEntry {
  question: string;
  answer: string;
}

export interface RouteMeta {
  path: string;
  kind: RouteKind;
  lang?: HomeLanguage;
  htmlLang?: string;
  localizedSubpage?: LocalizedSubpageEntry;
  alternates?: readonly { hreflang: string; href: string }[];
  title: string;
  description: string;
  canonical: string;
  ogType: 'website' | 'article';
  changefreq: 'weekly' | 'monthly';
  priority: string;
  lastmod: string;
  planet?: Planet;
  planetSlug?: PlanetSlug;
  cityGuide?: CityGuide;
  scenarioGuide?: ScenarioRoute;
  angleGuide?: AngleRoute;
  toolSlug?: ToolSlug;
  cityPairSlug?: CityPairSlug;
  celebrityId?: CelebritySlug;
  jsonLd: Record<string, unknown>[];
}

export function socialMeta(meta: RouteMeta) {
  const report =
    meta.kind === 'sample-report' ||
    meta.kind === 'tool-landing' ||
    meta.kind === 'localized-subpage' ||
    meta.kind === 'city-pair';
  const image = `${SITE_ORIGIN}/mapyourstars-${report ? 'tool' : 'home'}-og-v1.png`;
  const alt = report
    ? 'A sample report opens at Chapter I beside a planetary line diagram.'
    : 'A gold planetary line crosses a gridded globe in a sample atlas.';
  const localeAlternate = ogLocaleAlternateFor(meta.lang);
  return {
    'og:type': meta.ogType,
    'og:site_name': SITE_NAME,
    'og:locale': ogLocaleFor(meta.lang),
    ...(localeAlternate ? { 'og:locale:alternate': localeAlternate } : {}),
    'og:url': meta.canonical,
    'og:title': meta.title,
    'og:description': meta.description,
    'og:image': image,
    'og:image:type': 'image/png',
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:alt': alt,
    'twitter:card': 'summary_large_image',
    'twitter:title': meta.title,
    'twitter:description': meta.description,
    'twitter:image': image,
    'twitter:image:alt': alt,
  };
}

export const PLANET_SLUG_MAP: Record<Planet, PlanetSlug> = {
  Sun: 'sun-line',
  Moon: 'moon-line',
  Mercury: 'mercury-line',
  Venus: 'venus-line',
  Mars: 'mars-line',
  Jupiter: 'jupiter-line',
  Saturn: 'saturn-line',
  Uranus: 'uranus-line',
  Neptune: 'neptune-line',
  Pluto: 'pluto-line',
  Chiron: 'chiron-line',
  NorthNode: 'north-node-line',
};

export const SLUG_TO_PLANET: Record<PlanetSlug, Planet> = {
  'sun-line': 'Sun',
  'moon-line': 'Moon',
  'mercury-line': 'Mercury',
  'venus-line': 'Venus',
  'mars-line': 'Mars',
  'jupiter-line': 'Jupiter',
  'saturn-line': 'Saturn',
  'uranus-line': 'Uranus',
  'neptune-line': 'Neptune',
  'pluto-line': 'Pluto',
  'chiron-line': 'Chiron',
  'north-node-line': 'NorthNode',
};

export const TOOL_SLUGS: readonly ToolSlug[] = [
  'relocation-chart-calculator',
  'birthday-solar-return-map',
  'astrocartography-for-love',
  'couples-astrocartography',
  'best-places-to-live-astrology',
  'compare-cities',
] as const;

export const CELEBRITY_SLUGS: readonly CelebritySlug[] = [
  'taylor-swift',
  'albert-einstein',
  'princess-diana',
  'frida-kahlo',
] as const;

export function planetToRoute(planet: Planet): string {
  return `/lines/${PLANET_SLUG_MAP[planet]}/`;
}

export function normalizePathname(pathname: string): string {
  const withoutQuery = pathname.split('?')[0].split('#')[0];
  const trimmed = withoutQuery.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}

// Each public route is emitted as a directory containing index.html.
function pageUrl(path: string): string {
  const route = normalizePathname(path);
  return SITE_ORIGIN + (route === '/' ? route : route + '/');
}

function buildBreadcrumb(items: { name: string; path: string }[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: pageUrl(item.path),
    })),
  };
}

function buildFaqSchema(faqs: readonly FaqEntry[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

function buildArticleSchema(
  headline: string,
  description: string,
  path: string,
  modified = SITE_LASTMOD,
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline,
    description,
    mainEntityOfPage: pageUrl(path),
    dateModified: modified,
    author: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE_ORIGIN,
    },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE_ORIGIN,
    },
  };
}

/* ============================================================================
   60 Authentic Planet Line FAQs (5 per planet × 12 bodies)
   Shared verbatim between PlanetLineGuidePage.tsx and FAQPage JSON-LD
   ============================================================================ */

export const PLANET_FAQS: Record<Planet, readonly FaqEntry[]> = {
  Sun: [
    {
      question: 'What is the difference between a Sun MC line and a Sun ASC line?',
      answer:
        'A Sun Midheaven (MC) line runs straight north-to-south along the meridian where the Sun stood highest overhead at your birth, emphasizing public leadership, reputation, and visible creative output. A Sun Ascendant (ASC) line curves across latitudes where the Sun was rising on the eastern horizon, shifting personal vitality, first impressions, and everyday confidence.',
    },
    {
      question: 'How close do I need to be to my Sun line to feel its resonance?',
      answer:
        'MapYourStars applies a smooth raised-cosine orb out to 350 km. Inside 50 km the orb weight sits above 95% and the solar spotlight feels unmistakable; between 100 km and 200 km the resonance remains clear yet breathable; beyond 350 km the angular line contributes zero direct weight.',
    },
    {
      question: 'Is a Sun IC line good for career growth or better for family and rest?',
      answer:
        'Sun IC anchors the Sun directly beneath the lower meridian, pouring warmth into domestic space, creative studio sanctuaries, and inner grounding. While it can quietly refuel long-term ambition, it is traditionally favored for restorative living, writing, or building a sunlit home base rather than chasing public applause.',
    },
    {
      question: 'Can a Sun line ever feel overwhelming or exhausting?',
      answer:
        'Yes. Living directly inside a tight Sun MC or Sun ASC corridor can make daily life feel brightly lit and constantly observed. Keeping private offline rituals and checking whether Saturn or Mars lines cross nearby helps prevent burnout from chasing constant visibility.',
    },
    {
      question: 'How does birth-time uncertainty affect my Sun line locations?',
      answer:
        'Because Earth rotates roughly 1 degree every 4 minutes, a 15-minute birth-time difference moves all four Sun lines by 3.75 degrees of longitude—about 330 km at mid-latitudes. Always check the ±15m stability scrubber before relocating for a single tight Sun line.',
    },
  ],
  Moon: [
    {
      question: 'Why is the Moon IC line often called the strongest sanctuary line?',
      answer:
        'On the Moon Imum Coeli (IC) meridian, the Moon sat at the lowest point beneath the earth at birth—the traditional angle of roots, home, and emotional safety. Cities inside this corridor often evoke immediate familiarity, quieter nervous-system cadence, and a strong pull toward water, cooking, and close domestic life.',
    },
    {
      question: 'Does a Moon line make daily life overly emotional or changeable?',
      answer:
        'A Moon ASC or Moon MC line heightens emotional receptivity to street atmosphere, weather, and public mood. That sensitivity is a gift for hospitality, storytelling, caregiving, and intuition, provided you protect calm living quarters where you can decompress after crowded days.',
    },
    {
      question: 'How does a Moon DSC line influence relationships and friendships?',
      answer:
        'Where the Moon sits on the western Descendant horizon, social barriers tend to soften early. Conversations move quickly past surface small talk toward warmth, caretaking, and mutual trust, making Moon DSC cities memorable for family reunions and emotionally candid partnerships.',
    },
    {
      question: 'How fast does the Moon move if my birth time is only approximate?',
      answer:
        'Like every planet, the Moon’s four terrestrial lines shift 3.75 degrees of longitude for every 15 minutes of birth-time uncertainty due to Earth’s rotation, plus a tiny additional shift from the Moon’s own orbital motion (~0.5 degrees per hour). Running a ±15m sensitivity audit confirms whether a coastal sanctuary stays solidly inside your orb.',
    },
    {
      question: 'Should I visit a Moon line first before relocating there permanently?',
      answer:
        'A two-week stay in a residential neighborhood—not just a tourist district—is ideal. Notice your sleep quality, appetite, and how your shoulders feel walking home at dusk; Moon lines announce themselves through bodily ease rather than dramatic external milestones.',
    },
  ],
  Mercury: [
    {
      question: 'What kinds of careers and projects thrive along a Mercury MC line?',
      answer:
        'Mercury on the Midheaven amplifies writing, journalism, software architecture, teaching, trade, languages, and public speaking. Cities inside a tight Mercury MC orb reward clear articulation, frequent networking, and turning rapid ideas into published work.',
    },
    {
      question: 'Why do Mercury ASC cities feel mentally electric and fast-paced?',
      answer:
        'Mercury on the rising horizon puts curiosity and conversation right at the surface of daily movement. Commutes, bookshops, cafés, and chance introductions tend to generate ideas quickly, making Mercury ASC corridors favorites for digital nomads, researchers, and students.',
    },
    {
      question: 'Is a Mercury IC line good for remote work or writing a book?',
      answer:
        'Yes. Mercury on the lower meridian channels intellectual energy indoors into study, research, journaling, and structured home offices. It softens the street-level rush of Mercury ASC while keeping mental clarity razor-sharp behind closed doors.',
    },
    {
      question: 'What is the main watch-out when living directly on a Mercury line?',
      answer:
        'Mental overstimulation and scattered attention. With so many conversations, side projects, and routes competing for curiosity, establishing screen-free evenings and single-task mornings keeps Mercury’s agility from turning into nervous exhaustion.',
    },
    {
      question: 'How does Mercury DSC differ from Venus DSC for partnerships?',
      answer:
        'While Venus DSC emphasizes aesthetic ease, warmth, and romantic magnetism, Mercury DSC prioritizes wit, dialogue, banter, and shared curiosity. It draws collaborators, editors, and partners with whom conversation never runs dry.',
    },
  ],
  Venus: [
    {
      question: 'Is the Venus DSC line really the best astrocartography line for love?',
      answer:
        'Venus on the Descendant is the classic corridor for romantic magnetism, warm hospitality, and harmonious one-on-one partnerships because it places the planet of affection directly on the relationship horizon. However, Moon DSC, Sun DSC, and Jupiter DSC can also cultivate deeply fulfilling bonds depending on your natal chart and chapter.',
    },
    {
      question: 'What is the difference between living on a Venus MC line versus a Venus IC line?',
      answer:
        'Venus MC brings diplomacy, artistic polish, and aesthetic recognition into public career and creative reputation. Venus IC turns that same grace inward toward interiors, gardens, culinary pleasure, and peaceful private living.',
    },
    {
      question: 'Can a Venus line also support financial flow and career opportunity?',
      answer:
        'Yes. Across MapYourStars’ five-dimension scoring model, Venus carries strong positive affinities not only for Love and Peace, but also for Wealth and creative Career—especially in design, hospitality, arts, curation, luxury goods, and relationship-driven ventures.',
    },
    {
      question: 'Are there any downsides to relocating directly onto a Venus line?',
      answer:
        'Comfort and social ease can occasionally blunt urgency or make it harder to say an honest no. Checking whether a Saturn or Jupiter line also supports the region—and setting clear personal creative goals—keeps Venusian sweetness grounded and productive.',
    },
    {
      question: 'What if no major city sits directly on my Venus line?',
      answer:
        'Check two complementary layers: first, cities within the full 350 km raised-cosine orb still receive meaningful Venus weight; second, inspect Venus paran latitude crossings, which extend a subtle horizontal band around the entire parallel even when the meridian crosses an ocean.',
    },
  ],
  Mars: [
    {
      question: 'Should I avoid Mars lines completely in astrocartography?',
      answer:
        'Not necessarily. Mars lines are classified as high-intensity proving grounds rather than universally negative zones. They provide extraordinary initiative, athletic drive, and breakthrough courage for time-boxed sprints, launches, or bold pivots—though they can feel wired for long-term nervous-system rest.',
    },
    {
      question: 'Why does a Mars IC line feel intense at home?',
      answer:
        'Mars on the lower meridian brings heat and restlessness into domestic foundations. It excels when you are renovating, breaking stagnant household patterns, or executing an intense short-term push, but many travelers prefer a calmer Moon, Venus, or Jupiter IC corridor for multi-year leases.',
    },
    {
      question: 'How does Mars MC support ambitious career goals?',
      answer:
        'Mars crowning the Midheaven cuts through hesitation and fuels visible execution—ideal for founding a company, shipping demanding work, or competing in high-stakes fields. Pairing Mars MC with deliberate recovery routines prevents rivalry or impatience from spilling over.',
    },
    {
      question: 'What happens along a Mars DSC relationship horizon?',
      answer:
        'Mars on the Descendant generates immediate chemistry, candor, and vivid boundaries. You tend to meet assertive, direct people who wake up your backbone; staying fair and avoiding unnecessary power struggles turns that spark into fierce loyalty.',
    },
    {
      question: 'How does MapYourStars score Mars cities in its Crucible Avoidance Map?',
      answer:
        'When a Mars, Saturn, or Pluto line passes tightly within 260 km without strong Venus/Jupiter/Moon buffering, MapYourStars flags the city as a high-tension Crucible Zone with an explicit friction score so you can decide intentionally whether to sprint there or rest elsewhere.',
    },
  ],
  Jupiter: [
    {
      question: 'Why is the Jupiter line considered the premier abundance and growth corridor?',
      answer:
        'Jupiter carries the highest Wealth and Nomad affinities in locational astrology, pairing broad perspective with timely introductions, publishing reach, travel ease, and cross-border opportunity. Cities inside a tight Jupiter orb often feel wider and more welcoming than expected.',
    },
    {
      question: 'Which Jupiter angle is best for career expansion versus travel?',
      answer:
        'Jupiter MC concentrates expansion into vocation, international visibility, leadership, and financial scale. Jupiter ASC puts that buoyant tailwind directly into your stride, making it a favorite for solo relocation, sabbaticals, study abroad, and nomadic chapters.',
    },
    {
      question: 'What does a Jupiter IC line feel like for home life?',
      answer:
        'Jupiter on the lower meridian fosters spacious living arrangements, warm hospitality, generous family gatherings, and inner optimism. It is prized by people looking for a broad, hopeful anchor rather than a high-pressure metropolitan climb.',
    },
    {
      question: 'Can a Jupiter line lead to overcommitment or overspending?',
      answer:
        'Yes—Jupiter magnifies whatever habits you bring through customs. Because doors open easily and enthusiasm runs high, simple budgets, clear calendar boundaries, and selective commitments ensure abundance compounds rather than scatters.',
    },
    {
      question: 'Do Jupiter paran crossings work even if my Jupiter meridian runs through the ocean?',
      answer:
        'Yes. Whenever Jupiter’s line intersects another planet’s line at sea, the resulting paran activates the entire east-west latitude band within roughly ±1 degree, letting coastal and inland cities along that parallel echo Jupiter’s expansive tone.',
    },
  ],
  Saturn: [
    {
      question: 'Is a Saturn line always difficult, or can it build lasting career success?',
      answer:
        'Saturn is demanding rather than hostile. Along a Saturn MC meridian, shortcuts fail and applause arrives slowly, yet disciplined craftsmanship compounds into durable authority, institutional respect, and mastery that outlasts quick trends.',
    },
    {
      question: 'Why do people describe Saturn ASC or Saturn IC cities as quiet or solitary?',
      answer:
        'Saturn strips away superficial noise and casual distractions. On the Ascendant or Imum Coeli, social circles narrow to what is genuinely dependable, which can feel stark during a short visit but deeply stabilizing when you intentionally seek focus and clean boundaries.',
    },
    {
      question: 'When is the right time in life to visit or live on a Saturn line?',
      answer:
        'Saturn corridors reward chapters dedicated to finishing a degree, writing a rigorous book, establishing operational systems, or committing to a long-term craft. They are usually poor fits if you are seeking an effortless vacation or light social warmth.',
    },
    {
      question: 'What happens to relationships along a Saturn DSC line?',
      answer:
        'Saturn on the Descendant stress-tests promises early. Flimsy arrangements tend to dissolve quickly, while committed partnerships, business contracts, and loyal friendships deepen through clear accountability and mutual reliability.',
    },
    {
      question: 'How far should I stay from a Saturn line if I want a lighter relocation?',
      answer:
        'MapYourStars tapers planetary orb weight smoothly to zero at 350 km (and flags peak tension inside 260 km). Choosing a destination more than 350 km from a Saturn line removes direct angular Saturn weight from your composite city score.',
    },
  ],
  Uranus: [
    {
      question: 'Why do Uranus lines trigger sudden pivots and unconventional breakthroughs?',
      answer:
        'Uranus represents originality, autonomy, and structural disruption. When placed on an angle, stale scripts lose their grip quickly—sparking serendipitous encounters, inventive career detours, and fresh personal freedom.',
    },
    {
      question: 'Is a Uranus ASC or Uranus MC line good for creative entrepreneurs and nomads?',
      answer:
        'Yes. Uranus holds one of the highest Nomad affinities in MapYourStars, thriving in experimental arts, technology, independent media, and unconventional lifestyles. Expect inspiration and surprises rather than rigid five-year predictability.',
    },
    {
      question: 'Why do many people prefer visiting a Uranus IC line rather than buying property there?',
      answer:
        'Uranus on the lower meridian keeps domestic arrangements fluid—frequent moves, flexible leases, and sudden changes of scenery are common. It can bring liberating fresh air after a stagnant chapter, though it rarely settles into quiet routine.',
    },
    {
      question: 'What are relationships like along a Uranus DSC horizon?',
      answer:
        'Uranus DSC attracts original thinkers, unconventional bonds, and electric chemistry that resists traditional templates. Relationships thrive here when both people cherish personal space, honesty, and shared curiosity.',
    },
    {
      question: 'How can I stay grounded while spending a season on a Uranus line?',
      answer:
        'Treat sleep, daily movement, and written financial guardrails as non-negotiable anchors. When your nervous system has steady rhythms, Uranus’s voltage channels into brilliance instead of scatter.',
    },
  ],
  Neptune: [
    {
      question: 'What makes a Neptune line magical for artists, musicians, and writers?',
      answer:
        'Neptune softens rigid edges and heightens atmospheric perception—color, acoustics, coastline light, and symbolic imagination feel vivid. Filmmakers, composers, photographers, and contemplative writers often experience remarkable creative flow along Neptune ASC, IC, or MC lines.',
    },
    {
      question: 'Why do astrocartographers advise reading contracts carefully on Neptune lines?',
      answer:
        'Neptune’s poetic haze can blur practical boundaries, pricing, or unspoken expectations. Putting leases, deliverables, and travel logistics in clear writing lets you enjoy the dreamlike beauty without waking up to avoidable confusion.',
    },
    {
      question: 'How does a Neptune IC line compare to a Moon IC line for rest?',
      answer:
        'Moon IC feels warm, domestic, and warmly rooted in everyday rituals like cooking and neighborhood walks. Neptune IC feels quieter, more oceanic, and contemplative—ideal for coastal retreats, deep sleep, meditation, and stepping out of hustle culture.',
    },
    {
      question: 'What should I watch for on a Neptune DSC relationship line?',
      answer:
        'Neptune on the Descendant creates tender, cinematic chemistry where empathy flows effortlessly. Give new connections ordinary daylight weeks to confirm shared reality so genuine devotion stays distinct from idealization.',
    },
    {
      question: 'Can a Neptune line feel draining in dense, noisy cities?',
      answer:
        'Because Neptune increases sensitivity to ambient crowds and moods, choosing quieter neighborhoods near water, parks, or natural light makes a dramatic difference compared to loud, high-stress downtown cores.',
    },
  ],
  Pluto: [
    {
      question: 'Why do Pluto lines have such an intense reputation in astrocartography?',
      answer:
        'Pluto governs depth, truth, shadow work, and irreversible transformation. Cities inside a tight Pluto orb strip away superficial polish quickly—accelerating reinvention, concentrated leverage, and candid emotional reckoning.',
    },
    {
      question: 'When can a Pluto MC line be genuinely empowering?',
      answer:
        'When you are ready to stop playing small in your career and step into substantive leadership, research, psychology, finance, or transformative creative work. Pluto MC is unforgiving of half-hearted roles, yet formidable when your ambition is authentic.',
    },
    {
      question: 'What happens when you live on a Pluto IC or Pluto ASC line?',
      answer:
        'Pluto IC brings buried family patterns or outgrown private chapters to the surface so they can be retired cleanly. Pluto ASC amplifies personal magnetism and presence—rooms notice you immediately, and each season tends to shed an older identity.',
    },
    {
      question: 'How does a Pluto DSC horizon affect close partnerships?',
      answer:
        'Pluto on the Descendant acts as an unfiltered mirror. Polite surface dynamics rarely last long; relationships either deepen into fierce mutual honesty or reveal power imbalances that demand clean boundaries.',
    },
    {
      question: 'Should beginners relocate to a Pluto line for a fresh start?',
      answer:
        'Most travelers explore Pluto lines intentionally for focused personal turning points or short research trips rather than casual ease. Checking your Crucible Avoidance Map and pairing any visit with strong personal support keeps transformation constructive.',
    },
  ],
  Chiron: [
    {
      question: 'How does MapYourStars compute Chiron lines locally without external servers?',
      answer:
        'MapYourStars integrates published JPL/MPC J2000 Keplerian orbital elements for Chiron (semi-major axis 13.698 AU, eccentricity 0.3792, inclination 6.931°) directly in your browser, solving Kepler’s equation and rotating geocentric ecliptic coordinates into apparent equatorial (RA, Dec) for all four angular lines.',
    },
    {
      question: 'Are Chiron lines painful, or are they healing sanctuaries?',
      answer:
        'Chiron blends honest vulnerability with earned repair. Visiting a Chiron line may briefly touch an old bruise or tender memory, yet it does so in warm daylight—often leading to self-acceptance, skilled mentoring, therapy breakthroughs, or deeper peace.',
    },
    {
      question: 'What is the meaning of a Chiron MC line in career and vocation?',
      answer:
        'Chiron on the Midheaven turns lived experience into trusted public wisdom. Educators, clinicians, writers, founders, and artists often discover that dropping rehearsed perfection along a Chiron MC corridor makes their work resonate far more deeply.',
    },
    {
      question: 'How does Chiron IC differ from Chiron DSC?',
      answer:
        'Chiron IC centers repair in private space, ancestry, and everyday somatic routines—helping old family weight soften over quiet seasons. Chiron DSC works through candid one-on-one mirrors, mentors, and equals who loosen long-held relational armor.',
    },
    {
      question: 'Why do many basic astrocartography calculators omit Chiron lines?',
      answer:
        'Standard ten-planet scripts only project the Sun through Pluto. MapYourStars expands the atlas to 12 celestial bodies (48 planetary lines total) so both Chiron’s repair corridors and the True North Node’s trajectory lines appear alongside classical planets.',
    },
  ],
  NorthNode: [
    {
      question: 'What does the Lunar North Node line represent in astrocartography?',
      answer:
        'The North Node marks the ascending intersection of the Moon’s orbit with the ecliptic—symbolizing uncharted growth, future calling, and fateful encounters that pull you past comfortable repetition toward the person you are becoming.',
    },
    {
      question: 'How does MapYourStars calculate True North Node lines?',
      answer:
        'MapYourStars evaluates Jean Meeus’s Astronomical Algorithms (Chapter 47) mean lunar node plus periodic solar and lunar perturbation terms on the ecliptic plane, then converts straight to apparent equatorial coordinates to plot all four angular curves.',
    },
    {
      question: 'What happens along a North Node DSC versus North Node MC line?',
      answer:
        'North Node DSC brings pivotal allies, mentors, and partnerships that bend your trajectory farther than solo effort could. North Node MC stretches your public vocation into unfamiliar leadership roles and rooms that belong to your next decade.',
    },
    {
      question: 'Why can a North Node city feel slightly unfamiliar at first?',
      answer:
        'Unlike Moon IC—which feels immediately nostalgic and familiar—the North Node draws you toward growth edges you have not yet mastered. Initial nervousness often gives way to unmistakable momentum once you step into the stretch.',
    },
    {
      question: 'How does the North Node interact with my South Node on the opposite side of Earth?',
      answer:
        'Every North Node MC meridian pairs geometrically with the South Node on the opposing IC meridian 180 degrees away (and North Node ASC pairs with South Node DSC). Moving toward your North Node line consciously leans into expansion rather than old defaults.',
    },
  ],
};

/* ============================================================================
   25 Authentic Tool Landing Page FAQs (5 per tool × 5 tools)
   Shared verbatim between ToolLandingPage.tsx and FAQPage JSON-LD
   ============================================================================ */

export const TOOL_FAQS: Record<ToolSlug, readonly FaqEntry[]> = {
  'relocation-chart-calculator': [
    {
      question: 'What is a relocation birth chart and how is it calculated?',
      answer:
        'A relocation chart recalculates your exact UTC birth moment using the latitude and longitude of a new destination city. Every planet keeps its exact natal zodiac sign and degree, while your local sidereal time shifts the Ascendant, Midheaven, and Whole-Sign house placements.',
    },
    {
      question: 'Does moving to a new city change my natal zodiac signs or aspects?',
      answer:
        'No. Your Sun sign, Moon sign, planetary degrees, and mutual aspects remain permanently anchored to the instant of birth. Relocation changes the local terrestrial frame—which signs sit on the horizon and meridian, and which houses hold each planet.',
    },
    {
      question: 'Why does MapYourStars use Whole-Sign houses for relocated charts?',
      answer:
        'Whole-Sign houses align cleanly with classical Hellenistic practice and never collapse or distort at high northern or southern latitudes like Stockholm, Helsinki, or Reykjavik. Every relocated planet maps unambiguously to one of twelve houses.',
    },
    {
      question: 'How far east or west must I travel to change my relocated Rising sign?',
      answer:
        'Roughly 15 degrees of longitude shifts local sidereal time by one hour, which is often enough to rotate the Ascendant into a neighboring zodiac sign—though exact sign boundaries depend on your birth degree and destination latitude.',
    },
    {
      question: 'How does a relocation chart work alongside astrocartography lines?',
      answer:
        'An astrocartography line marks an exact alignment with an angle. The area around it is a separate distance range, called an orb. A relocation chart shows house placements for a specific city, including places between lines.',
    },
  ],
  'birthday-solar-return-map': [
    {
      question: 'What is a Relocated Solar Return or Birthday Map?',
      answer:
        'Your Solar Return is the exact UTC instant each year when the transiting Sun returns to the precise ecliptic longitude it held at your birth. Plotting the 48 planetary lines and relocated Ascendant for that UTC moment reveals how different cities frame your upcoming birthday year.',
    },
    {
      question: 'Why does my exact Solar Return sometimes occur a day before or after my calendar birthday?',
      answer:
        'Because the tropical solar year lasts approximately 365.2422 days, the Sun reaches your exact natal degree about 5 hours and 49 minutes later each year (jumping back on leap years). MapYourStars solves this instant deterministically via VSOP87 binary search to arcsecond precision.',
    },
    {
      question: 'Do I have to stay in the birthday city all year for a Solar Return map to resonate?',
      answer:
        'In traditional locational practice, observers celebrate the exact Solar Return instant at the chosen destination for a few days around their birthday to set the symbolic keynote of the coming solar year, then carry that intention home.',
    },
    {
      question: 'Which planetary lines are prioritized when choosing a birthday travel city?',
      answer:
        'MapYourStars lets you optimize by chapter focus—Love (Venus, Moon, DSC), Career (Sun, Jupiter, MC), Abundance (Jupiter, Venus), Peace (Moon, Venus, IC), or Overall—while automatically penalizing tight Saturn, Mars, and Pluto friction zones.',
    },
    {
      question: 'How accurate does my birth time need to be for a Solar Return map?',
      answer:
        'Your birth time determines your exact natal Sun degree to within a few arcminutes; an uncertainty of 15 minutes shifts the Solar Return timestamp by roughly 15 minutes too, shifting terrestrial longitudes by about 3.75 degrees. Use the ±15m check if your birth minute is estimated.',
    },
  ],
  'astrocartography-for-love': [
    {
      question: 'Which astrocartography lines are strongest for romance and deep connection?',
      answer:
        'Venus DSC, Moon DSC, Sun DSC, and Venus ASC lead MapYourStars’ Love scoring model because they place warmth, reciprocity, and aesthetic magnetism directly on the relationship or personal horizon. Venus IC and Moon IC also nurture tender long-term domestic harmony.',
    },
    {
      question: 'Can I still find meaningful love in a city without a Venus line?',
      answer:
        'Absolutely. Astrocartography describes atmospheric tailwinds, never rigid fate. Many lasting relationships begin along Jupiter DSC (generous allies), Sun DSC (mutual admiration), North Node DSC (fateful encounters), or in serene unmarked cities where your relocated 7th house activates.',
    },
    {
      question: 'What is the difference between Venus DSC and Pluto DSC in dating?',
      answer:
        'Venus DSC emphasizes mutual ease, warmth, shared pleasure, and unforced affection. Pluto DSC brings magnetic, all-or-nothing intensity that strips away superficial politeness—memorable and transformative, yet demanding clear emotional boundaries.',
    },
    {
      question: 'How do latitude paran crossings affect love cities?',
      answer:
        'A Venus–Jupiter or Sun–Moon paran crossing forms an east-west latitude ring around Earth. Cities sitting within ±1 degree of that latitude pick up a subtle, persistent relational harmony even if the direct meridian passes hundreds of kilometers offshore.',
    },
    {
      question: 'Is MapYourStars private when I enter my birth chart for love readings?',
      answer:
        'Yes. Every planetary calculation, relocated chart, and Love Sanctuary ranking executes 100% locally in your browser using deterministic VSOP87 astronomy—your birth details are never stored on any server.',
    },
  ],
  'couples-astrocartography': [
    {
      question: 'How does couples astrocartography find cities that work for both partners?',
      answer:
        'MapYourStars computes all 48 planetary lines independently for each traveler, scores every destination for each person, and blends the result using a balance-weighted formula (70% average + 30% minimum score + mutual intersection bonus) so one partner’s dream city never leaves the other drained.',
    },
    {
      question: 'What are Echo Planets in a shared couples map?',
      answer:
        'Echo Planets occur when the same celestial body—such as Venus, Jupiter, or the Moon—passes within 350 km of the same city for both partners simultaneously. These rare shared corridors create unmistakable thematic resonance for couples travel or relocation.',
    },
    {
      question: 'Can we compare more than two people for a family move or group trip?',
      answer:
        'Yes. MapYourStars supports 2 to 6 travelers in Together and Group Trip modes, computing composite harmony and highlighting destinations where every member of a couple, family, or creative crew catches a supportive tailwind.',
    },
    {
      question: 'How do private invite links work in Together mode?',
      answer:
        'When you generate a sync link for a partner or friend, the encoded birth parameters live strictly inside the client-side URL hash fragment (#sync=...). Hash fragments are never transmitted to application servers.',
    },
    {
      question: 'What if one partner has a Saturn or Pluto line in a city the other loves?',
      answer:
        'Our Balance Score explicitly surfaces asymmetric cities where one partner scores high while the other hits a high-friction Crucible Zone, helping couples choose balanced mutual sanctuaries instead of lopsided compromises.',
    },
  ],
  'compare-cities': [
    {
      question: 'How do I compare two cities with astrocartography?',
      answer: 'Enter your local birth date and time, select your birthplace, then choose two different destinations. Both columns use the same birth moment. Swap the cities to reverse the comparison, or try the fictional sample first.',
    },
    {
      question: 'What if I only know my approximate birth time?',
      answer: 'A few minutes can shift a line by many kilometres. Try the earliest and latest plausible times and look for changes. If you have no time at all, use the sample rather than guessing noon. For a repeated clock hour, check which UTC offset applies to your record.',
    },
    {
      question: 'What do Career, Lifestyle, Connections and Stability mean?',
      answer: 'These are four readings from the atlas. Career uses its work score, Lifestyle uses Wealth as a lens on material resources, Connections uses Love for social bonds, and Stability uses Peace for a sense of calm. They do not measure jobs, rent, safety or the likelihood of meeting someone.',
    },
    {
      question: 'How are the planetary line distances calculated?',
      answer: 'Each distance is the shortest path on a sphere from the city centre to a line at your birth moment. For each body we check rising (ASC), setting (DSC), overhead (MC) and lower meridian (IC) lines. The summary shows the nearest of the four, not the distance between cities.',
    },
    {
      question: 'Why do some scores tie at 45 out of 100?',
      answer: 'Each score starts at 45. A line has half its maximum weight at 175 km and none at 350 km or beyond. Tiny contributions are filtered out, and positive and negative effects can cancel. A tie is not a recommendation against either city.',
    },
    {
      question: 'Is the comparison free, and where does my birth information go?',
      answer: 'Compare as many pairs as you like for free. This tool calculates in your browser without uploading or saving your birth details. Clear my data removes the current inputs and results. The optional one-time Personal report ranks all 291 atlas cities and includes full interpretations.',
    },
  ],
  'best-places-to-live-astrology': [
    {
      question: 'How does MapYourStars rank the best places to live from my birth chart?',
      answer:
        'Every destination in our 291-city curated global atlas is evaluated across all 48 planetary lines using raised-cosine orb attenuation (0 to 350 km) and scored across five distinct dimensions—Career, Love, Wealth, Peace, and Nomad—before surfacing top Power Sanctuaries and Crucible Zones.',
    },
    {
      question: 'Can I filter my top astrocartography cities by climate, walkability, or budget?',
      answer:
        'Yes. Inside the Studio Place Dossier you can combine deterministic celestial scoring with practical real-world filters—continent, life focus, climate, walkable safety, cost tier, terrain, and nomad-friendliness—so top matches make sense on the ground.',
    },
    {
      question: 'What is included in the free Chapter I Celestial Monograph preview?',
      answer:
        'Every visitor can generate their full interactive 3D Earth map, browse rankings, and read their complete Chapter I monograph plate—including their #01 Lead Sanctuary engraved vector map, relocated alter-ego wheel, and active orb ledger—completely free with zero account required.',
    },
    {
      question: 'What should I do if I only know my birth time within 15 or 30 minutes?',
      answer:
        'Toggle the ±15m sensitivity envelope directly on the arrival form or Studio dock. MapYourStars re-scores all 291 cities across multiple shifted times and labels each destination High, Medium, or Time-Sensitive stability so you never rely on a fragile crossing.',
    },
    {
      question: 'Does astrocartography replace practical relocation research?',
      answer:
        'Never. MapYourStars is built for cultural self-reflection, creative exploration, and travel inspiration—helping you shortlist resonant destinations to pair with practical visa, cost-of-living, climate, and community research.',
    },
  ],
};

/* ============================================================================
   Planet Route SEO Copy
   ============================================================================ */

const PLANET_SEO_COPY: Record<
  Planet,
  { title: string; description: string }
> = {
  Sun: {
    title: 'Sun Line in Astrocartography: MC, IC, ASC & DSC Guide',
    description:
      'Read your Sun MC, IC, ASC and DSC lines with a 0–350 km distance guide, Rodden AA examples and an interactive 3D astrocartography map.',
  },
  Moon: {
    title: 'Moon Line in Astrocartography: Sanctuary, Home & Angles',
    description:
      'Explore Moon MC, IC, ASC and DSC lines in astrocartography through themes of home and belonging, a distance table and real chart examples.',
  },
  Mercury: {
    title: 'Mercury Line in Astrocartography: MC, IC, ASC & DSC',
    description:
      'Read your Mercury MC, IC, ASC & DSC lines for writing, career, study and nomad life. Compare 0–350 km orbs on a free 3D globe. For reflection only.',
  },
  Venus: {
    title: 'Venus Line in Astrocartography: Love, Beauty & Angles',
    description:
      'Explore Venus MC, IC, ASC & DSC lines for love, art and ease. Check 0–350 km orb decay, visit vs. relocate notes and a free 3D globe. For reflection only.',
  },
  Mars: {
    title: 'Mars Line in Astrocartography: Drive, Ambition & Friction',
    description:
      'Honest astrocartography guide to Mars MC, IC, ASC, and DSC lines—high-voltage momentum, crucible caution boundaries, orb distance decay, and pacing strategies.',
  },
  Jupiter: {
    title: 'Jupiter Line in Astrocartography: AC, MC, IC & DC Guide',
    description:
      'Trace Jupiter ASC (AC), MC, IC & DSC lines for growth and travel. Check 0–350 km orb weights, city distances and our free 3D globe. For reflection only.',
  },
  Saturn: {
    title: 'Saturn Line in Astrocartography: Mastery, Limits & Roots',
    description:
      'Grounded guide to Saturn MC, IC, ASC, and DSC lines in astrocartography—durable career authority, crucible warnings, 0–350 km orb decay, and timing when to relocate.',
  },
  Uranus: {
    title: 'Uranus Line in Astrocartography: Freedom & Breakthroughs',
    description:
      'Explore Uranus MC, IC, ASC and DSC lines in astrocartography, from creative shifts to reinvention, with orb weights, chart examples and a live globe.',
  },
  Neptune: {
    title: 'Neptune Line in Astrocartography: Art, Wonder & Boundaries',
    description:
      'Read Neptune MC, IC, ASC and DSC lines in astrocartography through themes of creative flow, imagination, coastal retreats and personal boundaries.',
  },
  Pluto: {
    title: 'Pluto Line in Astrocartography: Power, Depth & Reinvention',
    description:
      'Unflinching astrocartography guide to Pluto MC, IC, ASC, and DSC lines—deep transformation, crucible scoring, 0–350 km orb weights, Rodden AA distances, and FAQs.',
  },
  Chiron: {
    title: 'Chiron Line in Astrocartography: Healing & Wisdom Guide',
    description:
      'Explore Chiron MC, IC, ASC & DSC lines calculated locally from J2000 orbits—themes of repair, mentoring, 0–350 km orbs and FAQs. For reflection only.',
  },
  NorthNode: {
    title: 'North Node Line in Astrocartography: Calling & Trajectory',
    description:
      'Explore True North Node MC, IC, ASC and DSC lines with Meeus lunar-node calculations, a distance table and the interactive 3D globe.',
  },
};

const TOOL_SEO_COPY: Record<
  ToolSlug,
  { title: string; description: string; breadcrumbLabel: string }
> = {
  'relocation-chart-calculator': {
    title: 'Free Relocation Chart Calculator (Whole-Sign ASC & MC)',
    description:
      'Calculate a relocated birth chart in your browser. Compare natal and relocated rising signs, Midheaven shifts and Whole-Sign house placements.',
    breadcrumbLabel: 'Relocation Chart Calculator',
  },
  'birthday-solar-return-map': {
    title: 'Birthday Solar Return Map Calculator (2026–2027) | MapYourStars',
    description:
      'Calculate your solar return time in UTC, map the lines for your birthday and compare destinations by Love, Career and Peace scores.',
    breadcrumbLabel: 'Birthday Solar Return Map',
  },
  'astrocartography-for-love': {
    title: 'Astrocartography for Love: Venus, Moon & DSC Map',
    description:
      'Explore Venus DSC, Moon IC, Sun DSC and paran latitude bands on a 3D astrocartography map. Compare cities through the Love lens.',
    breadcrumbLabel: 'Astrocartography for Love',
  },
  'couples-astrocartography': {
    title: 'Couples & Group Astrocartography Compatibility Map (2–6)',
    description:
      'Overlay 2 to 6 birth charts on one living 3D Earth. Discover balanced shared sanctuaries, Echo Planets, and private hash-link invites with zero server storage.',
    breadcrumbLabel: 'Couples Astrocartography',
  },
  'compare-cities': {
    title: 'Compare Two Cities with Astrocartography for Free | MapYourStars',
    description: 'Compare two cities on one birth chart. See planetary line distances and scores for career, lifestyle, connections and stability. Free and private in your browser.',
    breadcrumbLabel: 'Compare Two Cities',
  },
  'best-places-to-live-astrology': {
    title: 'Best Places to Live by Astrology: Free 291-City Map',
    description:
      'Where should you live? Compare 291 cities free on a 3D astrocartography map across Career, Love & Peace, with ±15m checks. For reflection only.',
    breadcrumbLabel: 'Best Places to Live Astrology',
  },
};

/* ============================================================================
   Static manifest: the original atlas and editorial routes, plus translated homes
   ============================================================================ */

const WAVE1_I18N_LASTMOD = '2027-01-02';

const HOME_ALTERNATES = [
  ...HOMES.flatMap(({ lang, path }) =>
    lang === 'pt'
      ? [
          { hreflang: 'pt-BR', href: pageUrl(path) },
          { hreflang: 'pt', href: pageUrl(path) },
        ]
      : [{ hreflang: lang, href: pageUrl(path) }],
  ),
  { hreflang: 'x-default', href: pageUrl('/') },
];

function buildWave1ClusterAlternates(cluster: {
  readonly en: string;
  readonly es: string;
  readonly pt: string;
}) {
  return [
    { hreflang: 'en', href: pageUrl(cluster.en) },
    { hreflang: 'es', href: pageUrl(cluster.es) },
    { hreflang: 'pt-BR', href: pageUrl(cluster.pt) },
    { hreflang: 'pt', href: pageUrl(cluster.pt) },
    { hreflang: 'x-default', href: pageUrl(cluster.en) },
  ] as const;
}

const SUBPAGE_ALTERNATES_BY_KIND = {
  'best-places': buildWave1ClusterAlternates(LOCALIZED_SUBPAGE_CLUSTERS['best-places']),
  love: buildWave1ClusterAlternates(LOCALIZED_SUBPAGE_CLUSTERS.love),
  compare: buildWave1ClusterAlternates(LOCALIZED_SUBPAGE_CLUSTERS.compare),
} as const;

const TOOL_SLUG_TO_CLUSTER: Partial<Record<ToolSlug, keyof typeof SUBPAGE_ALTERNATES_BY_KIND>> = {
  'best-places-to-live-astrology': 'best-places',
  'astrocartography-for-love': 'love',
  'compare-cities': 'compare',
};

const HOME_ROUTE: RouteMeta = {
  path: '/',
  kind: 'home',
  lang: 'en',
  htmlLang: 'en',
  alternates: HOME_ALTERNATES,
  title: 'MapYourStars — Photorealistic 3D Celestial Astrocartography Atlas',
  description:
    'Explore 48 planetary lines on a free 3D astrocartography globe or 2D atlas. Compare cities, crossings and relocated charts calculated in your browser.',
  canonical: pageUrl('/'),
  ogType: 'website',
  changefreq: 'weekly',
  priority: '1.0',
  lastmod: '2026-12-30',
  jsonLd: [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: SITE_NAME,
      url: pageUrl('/'),
      applicationCategory: 'LifestyleApplication',
      operatingSystem: 'Web',
      browserRequirements: 'Requires JavaScript and WebGL-capable browser',
      description:
        'Interactive photorealistic 3D Earth and Vellum 2D astrocartography studio computing 48 planetary lines (12 bodies × MC/IC/ASC/DSC incl. Chiron & North Node), paran crossings, relocated charts, local space rays, and 2027 transits locally with deterministic VSOP87 astronomy.',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
      featureList: [
        'Interactive photorealistic 3D Celestial Earth and 2D Vellum Atlas modes',
        '48 planetary lines (12 bodies × MC/IC/ASC/DSC incl. Chiron & North Node) powered by deterministic VSOP87, Keplerian Chiron, and Meeus lunar-node astronomy',
        'Birth-moment Solar Terminator shadow, Paran Crossings, Local Space rays, and 2027 transits',
        'Live Relocated Nativity Wheel with Whole-Sign ASC/MC shifts',
        'Live horological birth-time sensitivity scrubber (±15m / ±30m)',
        'My Life Map personal journey tracker with Great-Circle arcs',
        '2-city side-by-side comparison and 2–6 traveler Together mode',
        'Complimentary Chapter I Celestial Monograph preview and collectible 1080×1920 posters',
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: pageUrl('/'),
    },
  ],
};

const LOCALIZED_HOME_ROUTES = TRANSLATIONS.map(({ lang, path }): RouteMeta => {
  const { title, description, faqs } = localizedHomes[lang];
  const canonical = pageUrl(path);
  const htmlLang = htmlLangFor(lang);
  return {
    ...HOME_ROUTE,
    lang,
    htmlLang,
    path: normalizePathname(path),
    title,
    description,
    canonical,
    lastmod: lang === 'es' || lang === 'pt' ? WAVE1_I18N_LASTMOD : HOME_ROUTE.lastmod,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: SITE_NAME,
        url: canonical,
        description,
        inLanguage: htmlLang,
        applicationCategory: 'LifestyleApplication',
        operatingSystem: 'Web',
        offers: [
          { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          { '@type': 'Offer', name: 'Personal', price: '19', priceCurrency: 'USD', url: pageUrl('/sample-report') },
        ],
      },
      { ...buildFaqSchema(faqs), inLanguage: htmlLang, url: canonical },
    ],
  };
});

const LOCALIZED_SUBPAGE_ROUTES: RouteMeta[] = LOCALIZED_SUBPAGES.map((subpage): RouteMeta => {
  const copy = LOCALIZED_SUBPAGE_COPY[subpage.id];
  const canonical = pageUrl(subpage.path);
  const homePath = subpage.lang === 'es' ? '/es/' : '/pt/';
  return {
    path: normalizePathname(subpage.path),
    kind: 'localized-subpage',
    lang: subpage.lang,
    htmlLang: subpage.htmlLang,
    localizedSubpage: subpage,
    alternates: SUBPAGE_ALTERNATES_BY_KIND[subpage.kind],
    title: copy.title,
    description: copy.description,
    canonical,
    ogType: 'website',
    changefreq: 'monthly',
    priority: '0.9',
    lastmod: WAVE1_I18N_LASTMOD,
    jsonLd: [
      buildBreadcrumb([
        { name: SITE_NAME, path: '/' },
        { name: copy.breadcrumbHome, path: homePath },
        { name: copy.breadcrumbCurrent, path: subpage.path },
      ]),
      {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: `${copy.breadcrumbCurrent} — ${SITE_NAME}`,
        url: canonical,
        description: copy.description,
        inLanguage: subpage.htmlLang,
        applicationCategory: 'LifestyleApplication',
        operatingSystem: 'Web',
        offers: [
          { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          { '@type': 'Offer', name: 'Personal', price: '19', priceCurrency: 'USD', url: pageUrl('/sample-report') },
        ],
      },
      { ...buildFaqSchema(copy.faqs), inLanguage: subpage.htmlLang, url: canonical },
    ],
  };
});

const LINES_HUB_ROUTE: RouteMeta = {
  path: '/lines',
  kind: 'lines-hub',
  title: '48 Astrocartography Lines: ASC, DSC, MC & IC Meanings',
  description:
    'Browse all 48 astrocartography lines for 12 celestial bodies, including Chiron and the True North Node, across MC, IC, ASC and DSC angles.',
  canonical: pageUrl('/lines'),
  ogType: 'website',
  changefreq: 'monthly',
  priority: '0.9',
  lastmod: SITE_LASTMOD,
  jsonLd: [
    buildBreadcrumb([
      { name: 'Home', path: '/' },
      { name: 'Planetary Lines Index', path: '/lines/' },
    ]),
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: '48 Astrocartography Lines: ASC, DSC, MC & IC Meanings',
      url: pageUrl('/lines'),
      description:
        'Complete reference index of all 12 celestial bodies across Midheaven (MC), Imum Coeli (IC), Ascendant (ASC), and Descendant (DSC) angles.',
      hasPart: (Object.keys(PLANET_SLUG_MAP) as Planet[]).map((planet) => ({
        '@type': 'Article',
        name: `${PLANET_COLORS[planet].label} Line in Astrocartography`,
        url: pageUrl(planetToRoute(planet)),
      })),
    },
  ],
};

const CITY_GUIDE_ROUTES: RouteMeta[] = CITY_GUIDES.map(guide => {
  const { path, headline, description, city } = guide;
  const lastmod = '2027-01-01';
  return {
    path, kind: 'city-guide', cityGuide: guide,
    title: `${headline} | MapYourStars`, description, canonical: pageUrl(path), ogType: 'article',
    changefreq: 'monthly', priority: '0.7', lastmod,
    jsonLd: [
      buildBreadcrumb([{ name: 'MapYourStars', path: '/' }, { name: 'Planetary lines', path: '/lines/' }, { name: city.name, path }]),
      { ...buildArticleSchema(headline, description, path, lastmod), about: {
        '@type': 'City', name: city.name, geo: { '@type': 'GeoCoordinates', latitude: city.lat, longitude: city.lon },
      } },
    ],
  };
});

const SCENARIO_GUIDE_ROUTES: RouteMeta[] = SCENARIO_ROUTES.map(guide => {
  const { path } = guide;
  const { headline, description } = SCENARIO_GUIDES[path];
  const lastmod = '2027-01-01';
  return {
    path, kind: 'scenario-guide', scenarioGuide: guide,
    title: `${headline} | MapYourStars`, description, canonical: pageUrl(path), ogType: 'article',
    changefreq: 'monthly', priority: '0.7', lastmod,
    jsonLd: [
      buildBreadcrumb([
        { name: 'MapYourStars', path: '/' },
        { name: 'Planetary lines', path: '/lines/' },
        { name: headline, path },
      ]),
      buildArticleSchema(headline, description, path, lastmod),
    ],
  };
});

const ANGLE_GUIDE_ROUTES: RouteMeta[] = ANGLE_ROUTES.map(guide => {
  const { path, planet, angle } = guide;
  const { headline, seoTitle, description } = ANGLE_GUIDES[path];
  const lastmod = SEO_REFRESH_LASTMOD;
  return {
    path, kind: 'angle-guide', angleGuide: guide, planet,
    title: seoTitle ?? `${headline} | MapYourStars`,
    description, canonical: pageUrl(path), ogType: 'article',
    changefreq: 'monthly', priority: '0.7', lastmod,
    jsonLd: [
      buildBreadcrumb([
        { name: 'MapYourStars', path: '/' },
        { name: 'Planetary lines', path: '/lines/' },
        { name: `${planet} line`, path: planetToRoute(planet) },
        { name: `${planet} ${angle}`, path },
      ]),
      buildArticleSchema(headline, description, path, lastmod),
    ],
  };
});

const PLANET_ROUTES: RouteMeta[] = (
  Object.keys(PLANET_SLUG_MAP) as Planet[]
).map((planet) => {
  const slug = PLANET_SLUG_MAP[planet];
  const path = `/lines/${slug}`;
  const seo = PLANET_SEO_COPY[planet];
  const label = PLANET_COLORS[planet].label;
  const lastmod = REFRESHED_PLANETS.has(planet) ? SEO_REFRESH_LASTMOD : SITE_LASTMOD;
  return {
    path,
    kind: 'planet-line',
    title: seo.title,
    description: seo.description,
    canonical: pageUrl(path),
    ogType: 'article',
    changefreq: 'monthly',
    priority: '0.85',
    lastmod,
    planet,
    planetSlug: slug,
    jsonLd: [
      buildBreadcrumb([
        { name: 'Home', path: '/' },
        { name: 'Planetary Lines', path: '/lines' },
        { name: `${label} Line`, path },
      ]),
      buildArticleSchema(
        `The ${label} Line in Astrocartography: MC, IC, ASC & DSC Guide`,
        seo.description,
        path,
        lastmod,
      ),
      buildFaqSchema(PLANET_FAQS[planet]),
    ],
  };
});

const TOOL_ROUTES: RouteMeta[] = TOOL_SLUGS.map((toolSlug) => {
  const path = `/${toolSlug}`;
  const seo = TOOL_SEO_COPY[toolSlug];
  const lastmod =
    toolSlug === 'compare-cities' || toolSlug === 'best-places-to-live-astrology'
      ? SEO_REFRESH_LASTMOD
      : SITE_LASTMOD;
  const clusterKey = TOOL_SLUG_TO_CLUSTER[toolSlug];
  return {
    path,
    kind: 'tool-landing',
    ...(clusterKey ? { alternates: SUBPAGE_ALTERNATES_BY_KIND[clusterKey] } : {}),
    title: seo.title,
    description: seo.description,
    canonical: pageUrl(path),
    ogType: 'website',
    changefreq: 'monthly',
    priority: '0.9',
    lastmod,
    toolSlug,
    jsonLd: [
      buildBreadcrumb([
        { name: 'Home', path: '/' },
        { name: seo.breadcrumbLabel, path },
      ]),
      {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: `${seo.breadcrumbLabel} — ${SITE_NAME}`,
        url: pageUrl(path),
        applicationCategory: 'LifestyleApplication',
        operatingSystem: 'Web',
        description: seo.description,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
      buildFaqSchema(TOOL_FAQS[toolSlug]),
    ],
  };
});

const CITY_PAIR_ROUTES: RouteMeta[] = CITY_PAIRS.map((pair) => ({
  path: pair.path,
  kind: 'city-pair',
  title: pair.title,
  description: pair.description,
  canonical: pageUrl(pair.path),
  ogType: 'website',
  changefreq: 'monthly',
  priority: '0.85',
  lastmod: SEO_REFRESH_LASTMOD,
  cityPairSlug: pair.slug,
  jsonLd: [
    buildBreadcrumb([
      { name: 'Home', path: '/' },
      { name: 'Compare two cities', path: '/compare-cities' },
      { name: pair.breadcrumbLabel, path: pair.path },
    ]),
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: pair.h1,
      url: pageUrl(pair.path),
      description: pair.description,
      inLanguage: 'en',
      dateModified: SEO_REFRESH_LASTMOD,
      isPartOf: {
        '@type': 'WebSite',
        name: SITE_NAME,
        url: pageUrl('/'),
      },
    },
  ],
}));

const CELEBRITIES_HUB_ROUTE: RouteMeta = {
  path: '/celebrities',
  kind: 'celebrities-hub',
  title: 'Celebrity Astrocartography Archive (Rodden AA & A Charts)',
  description:
    'Explore Rodden-rated astrocartography charts for Taylor Swift, Albert Einstein, Princess Diana and Frida Kahlo with 48 lines on an interactive map.',
  canonical: pageUrl('/celebrities'),
  ogType: 'website',
  changefreq: 'monthly',
  priority: '0.85',
  lastmod: SITE_LASTMOD,
  jsonLd: [
    buildBreadcrumb([
      { name: 'Home', path: '/' },
      { name: 'Celebrity Archive', path: '/celebrities' },
    ]),
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Rodden-Rated Celebrity Astrocartography Archive',
      url: pageUrl('/celebrities'),
      description:
        'Deterministic 48-line planetary atlases computed from documented public-archive birth records for cultural illustration.',
    },
  ],
};

const CELEBRITY_ROUTES: RouteMeta[] = CELEBRITY_SLUGS.map((slug) => {
  const preset =
    CELEBRITY_PRESETS.find((p) => p.id === slug) ?? CELEBRITY_PRESETS[0];
  const rating = preset.roddenRating ?? 'AA';
  const path = `/celebrities/${slug}`;
  const title = `${preset.name} Astrocartography Map (Rodden ${rating} Chart)`;
  const description = `Explore the 48-line astrocartography map for ${preset.name} (Rodden ${rating}), including ranked cities, relocated angles and an interactive 3D globe.`;
  return {
    path,
    kind: 'celebrity-story',
    title,
    description,
    canonical: pageUrl(path),
    ogType: 'article',
    changefreq: 'monthly',
    priority: '0.8',
    lastmod: SITE_LASTMOD,
    celebrityId: slug,
    jsonLd: [
      buildBreadcrumb([
        { name: 'Home', path: '/' },
        { name: 'Celebrity Archive', path: '/celebrities' },
        { name: preset.name, path },
      ]),
      buildArticleSchema(
        `${preset.name} Astrocartography Map: Power Sanctuaries & Active Planetary Lines`,
        description,
        path,
      ),
    ],
  };
});

const EVERGREEN_ROUTES: RouteMeta[] = [
  {
    path: '/help',
    kind: 'help',
    title: 'Astrocartography Help Center: Map Lines, Birth Time & Billing | MapYourStars',
    description: 'Search answers about MC, IC, ASC and DSC lines, birth time accuracy, chart privacy, one-time report purchases and refunds. Contact MapYourStars support.',
    canonical: pageUrl('/help'),
    ogType: 'website',
    changefreq: 'monthly',
    priority: '0.7',
    lastmod: '2026-12-30',
    jsonLd: [
      buildBreadcrumb([{ name: 'Home', path: '/' }, { name: 'Help Center', path: '/help' }]),
      buildFaqSchema(HELP_ARTICLES),
    ],
  },
  {
    path: '/for-digital-nomads',
    kind: 'for-digital-nomads',
    title: 'Astrocartography for Digital Nomads: Compare Four Cities | MapYourStars',
    description: 'Compare remote work schedules in Lisbon, Chiang Mai, Tokyo and Mexico City. Explore your relocation chart and plan a trial stay in three steps.',
    canonical: pageUrl('/for-digital-nomads'),
    ogType: 'website',
    changefreq: 'monthly',
    priority: '0.8',
    lastmod: '2026-12-30',
    jsonLd: [
      buildBreadcrumb([{ name: 'Home', path: '/' }, { name: 'For digital nomads', path: '/for-digital-nomads' }]),
      buildFaqSchema(NOMAD_FAQS),
    ],
  },
  {
    path: '/how-to-read-astrocartography-map',
    kind: 'how-to-read',
    title: 'How to Read an Astrocartography Map (MC, IC, ASC, DSC & Orbs)',
    description:
      'Learn to read MC, IC, ASC and DSC lines on an astrocartography map. Check line distances, crossings, relocated charts and birth-time uncertainty.',
    canonical: pageUrl('/how-to-read-astrocartography-map'),
    ogType: 'article',
    changefreq: 'monthly',
    priority: '0.9',
    lastmod: GUIDE_MODIFIED,
    jsonLd: [
      buildBreadcrumb([
        { name: 'Home', path: '/' },
        {
          name: 'How to Read an Astrocartography Map',
          path: '/how-to-read-astrocartography-map/',
        },
      ]),
      buildArticleSchema(
        'How to Read an Astrocartography Map',
        'Field guide covering the four angular lines (MC, IC, ASC, DSC), 12 celestial bodies, orb distance attenuation, paran crossings, relocated Whole-Sign charts, Local Space, and birth-time sensitivity.',
        '/how-to-read-astrocartography-map/',
        GUIDE_MODIFIED,
      ),
    ],
  },
  {
    path: ANGLES_EXPLAINED_PATH,
    kind: 'angles-explained',
    title: ANGLES_EXPLAINED_TITLE,
    description: ANGLES_EXPLAINED_DESCRIPTION,
    canonical: pageUrl(ANGLES_EXPLAINED_PATH),
    ogType: 'article',
    changefreq: 'monthly',
    priority: '0.85',
    lastmod: ANGLES_EXPLAINED_LASTMOD,
    jsonLd: [
      buildBreadcrumb([
        { name: 'Home', path: '/' },
        { name: 'Planetary lines', path: '/lines/' },
        { name: 'Angles explained', path: `${ANGLES_EXPLAINED_PATH}/` },
      ]),
      buildArticleSchema(
        ANGLES_EXPLAINED_HEADLINE,
        ANGLES_EXPLAINED_DESCRIPTION,
        `${ANGLES_EXPLAINED_PATH}/`,
        ANGLES_EXPLAINED_LASTMOD,
      ),
      buildFaqSchema(ANGLES_EXPLAINED_FAQS),
    ],
  },
  {
    path: HONEYMOON_PATH,
    kind: 'honeymoon-guide',
    title: HONEYMOON_TITLE,
    description: HONEYMOON_DESCRIPTION,
    canonical: pageUrl(HONEYMOON_PATH),
    ogType: 'article',
    changefreq: 'monthly',
    priority: '0.85',
    lastmod: HONEYMOON_LASTMOD,
    jsonLd: [
      buildBreadcrumb([
        { name: 'Home', path: '/' },
        { name: 'Planetary lines', path: '/lines/' },
        { name: 'Honeymoon astrocartography', path: `${HONEYMOON_PATH}/` },
      ]),
      buildArticleSchema(
        HONEYMOON_HEADLINE,
        HONEYMOON_DESCRIPTION,
        `${HONEYMOON_PATH}/`,
        HONEYMOON_LASTMOD,
      ),
      buildFaqSchema(HONEYMOON_FAQS),
    ],
  },
  {
    path: GROUP_TRIP_PATH,
    kind: 'group-trip-planner',
    title: GROUP_TRIP_TITLE,
    description: GROUP_TRIP_DESCRIPTION,
    canonical: pageUrl(GROUP_TRIP_PATH),
    ogType: 'article',
    changefreq: 'monthly',
    priority: '0.85',
    lastmod: GROUP_TRIP_LASTMOD,
    jsonLd: [
      buildBreadcrumb([
        { name: 'Home', path: '/' },
        { name: 'Planetary lines', path: '/lines/' },
        { name: 'Group astrocartography trip planner', path: `${GROUP_TRIP_PATH}/` },
      ]),
      buildArticleSchema(
        GROUP_TRIP_HEADLINE,
        GROUP_TRIP_DESCRIPTION,
        `${GROUP_TRIP_PATH}/`,
        GROUP_TRIP_LASTMOD,
      ),
      buildFaqSchema(GROUP_TRIP_FAQS),
    ],
  },
  {
    path: '/sample-report',
    kind: 'sample-report',
    title: 'Sample Astrocartography Relocation Report | MapYourStars',
    description:
      'Preview a sample astrocartography report with city rankings, regional maps, 2026–2027 transits and a birth-time check. Read Chapter I free.',
    canonical: pageUrl('/sample-report'),
    ogType: 'article',
    changefreq: 'monthly',
    priority: '0.85',
    lastmod: SITE_LASTMOD,
    jsonLd: [
      buildBreadcrumb([
        { name: 'Home', path: '/' },
        { name: 'Sample Monograph Report', path: '/sample-report' },
      ]),
      buildArticleSchema(
        'Sample Astrocartography Relocation Report',
        'Live specimen Celestial Monograph demonstrating Chapter I free plate, Top Power Sanctuaries, Crucible Avoidance Zones, personal transits, and ±15m birth-time verification.',
        '/sample-report',
      ),
    ],
  },
  {
    path: '/methodology',
    kind: 'methodology',
    title: 'How Astrocartography Lines and City Distances Work | MapYourStars',
    description: METHOD_DESCRIPTION,
    canonical: pageUrl('/methodology'),
    ogType: 'website',
    changefreq: 'monthly',
    priority: '0.8',
    lastmod: METHOD_MODIFIED,
    jsonLd: [
      buildBreadcrumb([
        { name: 'Home', path: '/' },
        { name: 'Methodology & Privacy', path: '/methodology' },
      ]),
      {
        '@context': 'https://schema.org',
        '@type': 'AboutPage',
        url: pageUrl('/methodology'),
        name: 'From a birth time to a line on the globe',
        description: METHOD_DESCRIPTION,
        dateModified: METHOD_MODIFIED,
        inLanguage: 'en',
        about: { '@type': 'WebApplication', name: SITE_NAME, url: pageUrl('/') },
        isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: pageUrl('/') },
      },
    ],
  },
];

export const ROUTES_MANIFEST: readonly RouteMeta[] = [
  HOME_ROUTE,
  ...LOCALIZED_HOME_ROUTES,
  ...LOCALIZED_SUBPAGE_ROUTES,
  LINES_HUB_ROUTE,
  ...PLANET_ROUTES,
  ...ANGLE_GUIDE_ROUTES,
  ...CITY_GUIDE_ROUTES,
  ...SCENARIO_GUIDE_ROUTES,
  ...TOOL_ROUTES,
  ...CITY_PAIR_ROUTES,
  CELEBRITIES_HUB_ROUTE,
  ...CELEBRITY_ROUTES,
  ...EVERGREEN_ROUTES,
  {
    path: comparison.path,
    kind: 'comparison',
    title: comparison.title,
    description: comparison.description,
    canonical: pageUrl(comparison.path),
    ogType: 'article',
    changefreq: 'monthly',
    priority: '0.8',
    lastmod: comparison.modified,
    jsonLd: [
      buildBreadcrumb([{ name: 'Home', path: '/' }, { name: comparison.title, path: comparison.path }]),
      buildArticleSchema(comparison.title, comparison.description, comparison.path, comparison.modified),
      buildFaqSchema(comparison.faqs),
    ],
  },
  {
    path: astroSeekComparison.path,
    kind: 'astro-seek-comparison',
    title: astroSeekComparison.title,
    description: astroSeekComparison.description,
    canonical: pageUrl(astroSeekComparison.path),
    ogType: 'article',
    changefreq: 'monthly',
    priority: '0.8',
    lastmod: astroSeekComparison.modified,
    jsonLd: [
      buildBreadcrumb([{ name: 'Home', path: '/' }, { name: 'Astro-Seek Alternative', path: astroSeekComparison.path }]),
      buildArticleSchema(astroSeekComparison.title, astroSeekComparison.description, astroSeekComparison.path, astroSeekComparison.modified),
      buildFaqSchema(astroSeekComparison.faqs),
    ],
  },
];

const ROUTE_BY_PATH = new Map<string, RouteMeta>(
  ROUTES_MANIFEST.map((route) => [route.path, route]),
);

export function getRouteMeta(pathname: string): RouteMeta | undefined {
  return ROUTE_BY_PATH.get(normalizePathname(pathname));
}

export function isKnownRoute(pathname: string): boolean {
  return ROUTE_BY_PATH.has(normalizePathname(pathname));
}
