import { useMemo } from 'react';
import { SCENARIO_ROUTES } from '../data/scenarioRoutes';
import { SCENARIO_GUIDES } from '../data/scenarioGuides';
import { ANGLE_ROUTES } from '../data/angleRoutes';
import { Compass, Globe, Sparkles } from 'lucide-react';
import {
  DIMENSIONS,
  ORB_MAX_KM,
  computeChartFromBirthInput,
  distanceToLineKm,
  orbWeight,
  scoreCities,
} from '../engine';
import type { Angle, BirthInput, CityLocation, Dimension, Planet } from '../engine/types';
import {
  ANGLE_ORDER,
  ANGLE_STYLES,
  LINE_INTERPRETATIONS,
  PLANET_COLORS,
  PLANET_ORDER,
} from '../data/interpretations';
import { CELEBRITY_PRESETS, PRESET_DISCLAIMER } from '../data/celebrityPresets';
import rawCities from '../data/relocationCities.json';
import {
  PLANET_FAQS,
  SLUG_TO_PLANET,
  planetToRoute,
  type PlanetSlug,
} from '../seo/routesManifest';
import { EDITORIAL_THEME_CSS, type SeoPageProps } from './HowToReadPage';

export interface PlanetLineGuidePageProps extends SeoPageProps {
  planet?: Planet;
  slug?: PlanetSlug;
}

const ALL_CITIES = rawCities as CityLocation[];
const CURATED_CITIES = ALL_CITIES.filter((c) => c.tier !== 'unfiltered');

interface PlanetEditorialProfile {
  ephemerisNote: string;
  archetypeEssay: [string, string];
  affinities: Record<Dimension, number>;
  visitShort: string;
  visitSeason: string;
  relocateLong: string;
  pauseWhen: string;
  angleGeometryNote: Record<Angle, string>;
}

const PLANET_PROFILES: Record<Planet, PlanetEditorialProfile> = {
  Sun: {
    ephemerisNote:
      'Computed via VSOP87 apparent geocentric solar coordinates (RA, Dec) and Greenwich Apparent Sidereal Time. Because solar declination swings between −23.44° and +23.44° across the seasons, your Sun ASC and DSC curves bend dramatically across northern and southern latitudes while Sun MC and IC run due north–south from pole to pole.',
    archetypeEssay: [
      'In locational astronomy, the Sun line acts as an amplifier of vitality, authorship, and unmistakable personal visibility. Whereas quieter planetary meridians invite reflection behind the scenes, stepping inside a tight Sun corridor turns up the ambient wattage of daily life: strangers notice your posture, creative projects seek an audience, and playing small quickly begins to feel physically uncomfortable. For anyone recovering from a chapter of invisibility or second-guessing, a Sun corridor delivers clean solar clarity.',
      'Because MapYourStars models all five life dimensions simultaneously, the Sun registers its strongest pull in Career (+18 base affinity), Nomad vitality (+14), and Wealth (+12), with warm secondary resonance in Love (+10) and steady groundedness in Peace (+6). The specific angle determines where that daylight lands—overhead on the Midheaven for public craft, beneath the horizon on the Imum Coeli for radiant private sanctuary, rising in the east for embodied confidence, or setting in the west for luminous one-on-one partnerships.',
    ],
    affinities: { Career: 18, Love: 10, Wealth: 12, Peace: 6, Nomad: 14 },
    visitShort:
      'Ideal for keynote launches, portfolio shoots, celebratory reunions, or breaking creative inertia. Even a five-day stay inside 100 km of your Sun MC or ASC can reset posture and remind you how direct momentum feels.',
    visitSeason:
      'A three-month stay lets you build a visible body of work, launch a studio, or establish neighborhood recognition. Schedule quiet Sunday mornings off-grid so constant outward warmth never hardens into performance fatigue.',
    relocateLong:
      'Strong long-term anchor when you genuinely want leadership, creative authorship, or a sunlit family base (Sun IC). Before signing a multi-year lease, inspect whether Saturn or Pluto lines also cut near the same longitude.',
    pauseWhen:
      'If your nervous system is already burned out from public scrutiny and you crave total anonymity, a direct Sun MC corridor may feel overly bright until you have rested first along a Moon IC or Venus IC band.',
    angleGeometryNote: {
      MC: 'Sun MC traces a straight north–south meridian where the Sun stood at upper culmination at your birth instant. Every city along this longitude shares the same solar noon geometry regardless of hemisphere, concentrating visibility into reputation and vocation.',
      IC: 'Sun IC runs exactly 180° opposite Sun MC along the midnight meridian beneath Earth. Rather than pushing you onto a civic stage, this meridian directs solar warmth into domestic rituals, sunlit rooms, and self-authored creative recovery.',
      ASC: 'Sun ASC sweeps diagonally across Earth along the exact eastern twilight curve where the Sun was rising at birth. Because horizon curves shift noticeably with latitude, moving north or south along the curve fine-tunes how intensely daily vitality registers.',
      DSC: 'Sun DSC mirrors the western sunset horizon where the Sun was descending at your birth minute. Cities along this curve channel solar energy through interpersonal chemistry, generous mentors, and partners who draw out your boldest voice.',
    },
  },
  Moon: {
    ephemerisNote:
      'Computed via VSOP87 apparent geocentric lunar coordinates. Because the Moon completes a full orbit in 27.3 days and moves roughly 0.5° per hour against the fixed stars, accurate birth time matters closely—a 15-minute shift moves all four lunar lines by ~3.75° of terrestrial longitude plus subtle lunar motion.',
    archetypeEssay: [
      'The Moon line maps emotional resonance, bodily belonging, and the subtle cadence of everyday life. While solar and martial corridors announce themselves through ambition and pace, lunar geography whispers through atmosphere: how dusk settles on brickwork, whether a neighborhood kitchen feels immediately comforting, and how deeply you sleep on your first week in town. Cities inside a Moon orb heighten intuition and make the membrane between your inner mood and the surrounding street extraordinarily thin.',
      'Within MapYourStars’ scoring architecture, the Moon leads the entire twelve-body atlas in Peace (+24 base affinity) while offering deep warmth in Love (+16). Its Career (+2), Wealth (+6), and Nomad (+6) weights stay intentionally understated—not because you cannot thrive professionally on a Moon line, especially in hospitality, writing, care, or community arts, but because lunar cities prioritize nervous-system exhale and genuine roots over relentless external conquest.',
    ],
    affinities: { Career: 2, Love: 16, Wealth: 6, Peace: 24, Nomad: 6 },
    visitShort:
      'Remarkable for post-burnout recovery, family visits, grief integration, or quiet journaling near water. Book a residential apartment with a real kitchen rather than a bustling transit hotel to let the lunar cadence work.',
    visitSeason:
      'A one-to-six-month chapter allows your nervous system to decompress, rebuild sleep rhythms, and notice which relationships feel genuinely reciprocal when small talk drops away.',
    relocateLong:
      'Moon IC and Moon DSC rank among the most beloved long-term sanctuaries for raising a household, writing memoirs, or anchoring a gentle daily life—provided you choose a climate and neighborhood whose physical rhythm matches your sensitivity.',
    pauseWhen:
      'If you are hunting for detached competitive hustle or want to stay emotionally insulated from local mood swings, a tight Moon ASC or Moon MC city can feel porous until you build solid restorative boundaries.',
    angleGeometryNote: {
      MC: 'Moon MC marks the meridian where the Moon culminated overhead at birth. Public life and emotional authenticity intertwine tightly here, rewarding audiences and craft built on lived human empathy.',
      IC: 'Moon IC forms the classic homecoming meridian beneath Earth. Cities within 150 km frequently evoke instant familiarity, drawing attention toward domestic warmth, coastlines, heritage, and restorative stillness.',
      ASC: 'Moon ASC traces the curved eastern moonrise horizon of your birth minute. Impressions register vividly in the body—weather, architecture, and street kindness land straight in your chest.',
      DSC: 'Moon DSC follows the western moonset curve where emotional guards lower quickly across one-on-one tables, cultivating protective, candid friendships and affectionate domestic partnerships.',
    },
  },
  Mercury: {
    ephemerisNote:
      'Computed via VSOP87 apparent geocentric coordinates for Mercury. Because Mercury stays within 28° of the Sun in ecliptic longitude, your Mercury lines often travel in loose regional clusters near your Sun corridors, creating vivid dual-planet zones when both pass within 350 km of a city.',
    archetypeEssay: [
      'Mercury lines govern curiosity, articulation, commerce, transit, and the speed at which ideas become tangible conversations. Arriving inside a tight Mercury corridor feels like opening twelve fresh browser tabs in the best possible sense: bookshops yield the exact reference you needed, casual café chatter unlocks a project bottleneck, and long walks turn tangled thoughts into crisp paragraphs. Writers, engineers, teachers, traders, and multilingual travelers often find their sharpest intellectual cadence beneath Mercury.',
      'Across our deterministic five-dimension scoring matrix, Mercury stands out for Nomad agility (+20 base affinity) and Career articulation (+14), paired with solid Wealth trade flow (+10) and lighter Love (+6) and Peace (+4) notes. Mercury favors lively dialogue and mental exchange over quiet stillness—so the angle you pick (MC for publishing, IC for private study, ASC for constant motion, DSC for sharp-witted allies) determines whether that voltage turns into finished work or restless scatter.',
    ],
    affinities: { Career: 14, Love: 6, Wealth: 10, Peace: 4, Nomad: 20 },
    visitShort:
      'Prime territory for conferences, book research, language immersion, client negotiations, and exploratory city-hopping. Pack a notebook—insights arrive mid-commute rather than waiting for desk hours.',
    visitSeason:
      'Outstanding for writing a manuscript, launching a media venture, taking a fellowship, or testing remote-work hubs. Build evening screen curfews so lively curiosity does not crowd out deep sleep.',
    relocateLong:
      'Thrives for multi-year chapters when your livelihood revolves around communication, software, education, consulting, or trade. Pair Mercury with a calm neighborhood park or library so your mind has a quiet harbor.',
    pauseWhen:
      'If you are already mentally frayed from overthinking and endless logistics, relocating directly onto a 0–50 km Mercury ASC spike may keep your internal monologue humming late into the night.',
    angleGeometryNote: {
      MC: 'Mercury MC drops vertically from pole to pole where Mercury stood highest at birth. Reputation here travels by word of mouth, published work, speaking engagements, and nimble strategic thinking.',
      IC: 'Mercury IC anchors mental clarity inside private rooms along the lower meridian—transforming home into a productive study, archive, or quiet writing studio.',
      ASC: 'Mercury ASC curves across Earth where Mercury rose in the east, infusing daily street movement with quick observation, spontaneous detours, and approachable conversational spark.',
      DSC: 'Mercury DSC follows the western setting curve, magnetizing articulate collaborators, editors, and romantic partners whose humor and curiosity keep every dinner electric.',
    },
  },
  Venus: {
    ephemerisNote:
      'Computed via VSOP87 apparent geocentric Venusian coordinates. Because Venus never strays farther than 48° from the Sun, Venus corridors frequently complement nearby Sun or Mercury zones, and their horizon curves maintain gentle mid-latitude arcs across the world’s major cultural belts.',
    archetypeEssay: [
      'Few trajectories in astrocartography are sought after as eagerly as the Venus line—and for grounded reasons. Venus governs aesthetic coherence, sensory pleasure, hospitality, diplomacy, and unforced social magnetism. Stepping into a tight Venus corridor rarely feels like manic fireworks; instead, friction quietly melts out of ordinary afternoons. Light falls softly on stone plazas, strangers meet you halfway without armor, creative taste sharpens, and rooms open before you have to force a hard pitch.',
      'In MapYourStars’ transparent scoring formula, Venus claims the highest Love affinity (+26 base) alongside strong Peace (+20), Wealth (+18), Career (+10), and Nomad (+10) support. Because Venus softens edges across every single dimension without carrying negative friction weights, Venus cities frequently rise to the very top of Power Sanctuary rankings—especially when paired with a Jupiter paran or supportive relocated Ascendant.',
    ],
    affinities: { Career: 10, Love: 26, Wealth: 18, Peace: 20, Nomad: 10 },
    visitShort:
      'Unmatched for romantic getaways, artistic replenishment, design inspiration, culinary travel, and healing social fatigue. Even a long weekend inside 100 km of Venus ASC or DSC softens rigid stress patterns.',
    visitSeason:
      'A golden window for dating without cynicism, curating a creative portfolio, building diplomatic partnerships, or enjoying slower mornings that remind you why aesthetics and warmth matter.',
    relocateLong:
      'One of the highest-retention relocation corridors on Earth, supporting long-term partnerships, creative businesses, and graceful home life. Balance Venusian ease with concrete creative deadlines so comfort never turns into drift.',
    pauseWhen:
      'Rarely a caution zone, though if a chapter demands blunt conflict resolution or austere monastic discipline, Venus’s desire to keep the peace can tempt you to smooth over hard truths too politely.',
    angleGeometryNote: {
      MC: 'Venus MC runs due north–south where Venus culminated overhead at birth, elevating artistic reputation, diplomatic leadership, brand elegance, and goodwill in public rooms.',
      IC: 'Venus IC rests directly beneath Earth on the lower meridian, pouring beauty into interiors, gardens, slow dinners, and peaceful domestic harmony.',
      ASC: 'Venus ASC sweeps across the eastern rising curve, softening first impressions, brightening personal style, and making everyday city errands feel effortlessly welcoming.',
      DSC: 'Venus DSC traces the western setting horizon—the premier romantic and relational corridor where affectionate reciprocity and creative collaborations bloom naturally.',
    },
  },
  Mars: {
    ephemerisNote:
      'Computed via VSOP87 apparent geocentric Martian coordinates. Mars’s eccentric orbit produces wide seasonal swings in Earth-Mars distance and declination, shaping distinct meridian placements and sweeping horizon curves across your personal globe.',
    archetypeEssay: [
      'Mars lines carry unmistakable kinetic voltage: courage, physical drive, candor, and zero patience for stale hesitation. Rather than soothing you into a leisurely rhythm, a tight Mars corridor wakes up your backbone the moment you clear customs. Projects that languished in polite planning committees suddenly get shipped in six weeks; vague boundaries snap into clean lines; athletic energy surges. Mars does not flatter—it activates.',
      'MapYourStars treats Mars with candid realism rather than superstition. In our scoring table, Mars adds strong positive fuel to Career (+14), Nomad initiative (+12), and Wealth (+6), modest spark to Love (+4), and a clear −10 tension weight in Peace. When a Mars line crosses within 260 km without strong lunar or Venusian buffering, our Crucible Avoidance Map highlights the friction openly so you can choose Mars intentionally for focused sprints rather than expecting sleepy sanctuary.',
    ],
    affinities: { Career: 14, Love: 4, Wealth: 6, Peace: -10, Nomad: 12 },
    visitShort:
      'Terrific for athletic retreats, decisive business negotiations, product launches, or breaking out of months of procrastination. Channel the adrenaline deliberately into movement and bold milestones.',
    visitSeason:
      'Effective for a defined 60-to-120-day sprint—building a startup prototype, training for an endurance event, or renovating an outgrown chapter—with a planned cooldown destination afterward.',
    relocateLong:
      'Viable for fiercely independent builders, athletes, and founders who genuinely thrive on high-tempo competition and direct candor, provided you guard sleep hygiene and avoid picking unnecessary daily battles.',
    pauseWhen:
      'Pause before signing a long residential lease on a tight Mars IC or Mars ASC line if you are recovering from chronic stress, insomnia, or relational burnout—choose a calmer sanctuary first.',
    angleGeometryNote: {
      MC: 'Mars MC runs north–south at upper culmination, channeling competitive drive directly into visible career milestones, entrepreneurial launches, and decisive public leadership.',
      IC: 'Mars IC sits beneath the lower meridian, stirring restless heat inside private routines—powerful for breaking stagnant domestic patterns, challenging when you only crave quiet rest.',
      ASC: 'Mars ASC follows the eastern horizon curve, quickening physical stride, direct speech, and immediate initiative whenever you step onto the street.',
      DSC: 'Mars DSC curves along the western horizon, drawing passionate, unfiltered encounters where chemistry and friction travel along the exact same live wire.',
    },
  },
  Jupiter: {
    ephemerisNote:
      'Computed via VSOP87 apparent geocentric Jovian coordinates. As the largest planet in the solar system orbiting on a 11.86-year cycle, Jupiter’s slow declination drift creates stately, unbroken meridian lines and wide horizon arcs across every inhabited continent.',
    archetypeEssay: [
      'Jupiter is the horizon-widener of locational astronomy. Where tight cities can make ambition feel cramped or transactional, a Jupiter corridor opens the roof: generous introductions happen without rigid networking scripts, publishing or international work scales across borders, humor returns to everyday mishaps, and life feels as though a steady tailwind sits behind your shoulders. Many travelers report that even practical logistics—housing leads, studio spaces, wise mentors—align with uncanny ease near a Jupiter line.',
      'Across MapYourStars’ five-dimension architecture, Jupiter achieves the broadest positive profile of all twelve bodies: Wealth (+26), Nomad expansion (+24), Career (+22), Love (+14), and Peace (+14). Because Jupiter amplifies every sphere simultaneously, its only subtle watch-out is excess—saying yes to too many exciting doors at once or letting optimism outrun simple budgets.',
    ],
    affinities: { Career: 22, Love: 14, Wealth: 26, Peace: 14, Nomad: 24 },
    visitShort:
      'Prime destination for international conferences, milestone birthdays, creative pitch trips, and resetting scarcity mindset. Expect serendipitous detours that turn out better than the original itinerary.',
    visitSeason:
      'Extraordinary for study abroad, fellowships, market expansion, sabbatical travel, or testing a bold career chapter where cross-cultural reach matters.',
    relocateLong:
      'A premier long-term relocation corridor for abundance, hospitality, lifelong learning, and spacious optimism. Keep clear priorities and simple financial systems so expansion compounds cleanly over years.',
    pauseWhen:
      'Rarely cautionary, though if you are struggling with overcommitment, scattered focus, or runaway lifestyle inflation, pair Jupiter’s generosity with grounded weekly review habits.',
    angleGeometryNote: {
      MC: 'Jupiter MC traces the upper meridian of international reach, publishing scale, executive luck, and public generosity—a classic corridor for career breakthroughs.',
      IC: 'Jupiter IC anchors abundance at home along the lower meridian, encouraging airy rooms, warm hospitality, travel-rich family life, and deep inner confidence.',
      ASC: 'Jupiter ASC curves across the eastern rising horizon, lending buoyancy to solo arrival, natural charisma in unfamiliar cultures, and unmistakable personal tailwinds.',
      DSC: 'Jupiter DSC traces the western horizon, bringing worldly partners, generous patrons, and expansive alliances that double the horizon of what you imagine.',
    },
  },
  Saturn: {
    ephemerisNote:
      'Computed via VSOP87 apparent geocentric Saturnian coordinates across its 29.5-year orbital cycle. Saturn’s vertical MC/IC meridians and sweeping ASC/DSC curves remain rock-steady markers of structural gravity across your lifelong atlas.',
    archetypeEssay: [
      'Saturn lines are often misunderstood as places to flee, yet seasoned travelers recognize them as the forge of lasting mastery. Inside a tight Saturn corridor, shortcuts stop working and empty flattery dries up—what remains is honest architecture, earned competence, and clarity about what truly deserves your time. Life along Saturn moves at a measured, winter-crisp tempo: fewer casual parties, deeper commitments, and tangible results built from stone rather than hype.',
      'In MapYourStars’ transparent scoring model, Saturn combines a high Career weight (+16) and solid Wealth durability (+8) with clear friction weights in Love (−6), Nomad fluidity (−6), and Peace (−8). Our Crucible Avoidance Map surfaces tight Saturn crossings honestly so nobody wanders onto a Saturn ASC or IC line expecting an effortless beach holiday—while empowering builders, scholars, and disciplined leaders to use Saturn MC intentionally when forging a legacy.',
    ],
    affinities: { Career: 16, Love: -6, Wealth: 8, Peace: -8, Nomad: -6 },
    visitShort:
      'Well suited for focused writing retreats, rigorous exams, archival research, or closing a serious legal or operational milestone—less suited for carefree vacation escapism.',
    visitSeason:
      'Valuable when you intentionally want to ship a demanding credential, build disciplined health routines, or pare away distractions to finish a cornerstone project.',
    relocateLong:
      'Saturn MC can build formidable, multi-decade professional authority when you embrace patience and craft. For Saturn IC or ASC, evaluate climate light, community warmth, and emotional support carefully before committing long term.',
    pauseWhen:
      'Skip tight Saturn corridors if you are seeking spontaneous social ease, lighthearted romance, or gentle recovery after an already demanding year of heavy responsibility.',
    angleGeometryNote: {
      MC: 'Saturn MC cuts due north–south where Saturn stood overhead at birth, demanding visible craftsmanship and rewarding steady endurance with respected institutional authority.',
      IC: 'Saturn IC runs beneath Earth along the lower meridian, stripping away domestic clutter to build durable foundations—though solitude can feel pronounced without chosen community.',
      ASC: 'Saturn ASC sweeps the eastern horizon, sharpening posture, selectivity, and personal boundaries while testing self-criticism whenever you forget to rest.',
      DSC: 'Saturn DSC follows the western horizon, filtering out fragile connections early and deepening commitments built on accountability and winter-grade loyalty.',
    },
  },
  Uranus: {
    ephemerisNote:
      'Computed via VSOP87 apparent geocentric Uranian coordinates over its 84-year orbit. Because Uranus moves slowly across zodiacal degrees, your birth year defines a generational zodiac anchor while your exact birth minute pins Uranus’s four sharp lines to specific global longitudes.',
    archetypeEssay: [
      'Uranus is the lightning rod of the astrocartography atlas—the line of originality, sudden awakening, technological invention, and unapologetic autonomy. Stepping inside a Uranus orb breaks autopilot immediately. Rigid itineraries unravel into far better detours, stifling career templates stop making sense overnight, and eccentric allies appear sideways out of nowhere. If your life has grown predictable or boxed in by borrowed expectations, Uranus throws open every window at once.',
      'Within MapYourStars’ scoring table, Uranus ties Jupiter for the highest Nomad score (+24 base affinity), adds inventive spark to Career (+8) and Wealth (+4), and registers clear restlessness in Love (−4) and Peace (−10). Uranus trades cozy permanence for electric air: dazzling for reinvention, unconventional communities, and creative breakthroughs, yet rarely content to sit inside neat, unchanging routines.',
    ],
    affinities: { Career: 8, Love: -4, Wealth: 4, Peace: -10, Nomad: 24 },
    visitShort:
      'Electric for hackathons, avant-garde festivals, solo adventure trips, and shaking loose stale creative ruts. Leave half your schedule unbooked so serendipity has room to land.',
    visitSeason:
      'A brilliant three-to-six-month container for launching an original venture, reinventing your personal style, or exploring unconventional nomad hubs without signing rigid multi-year obligations.',
    relocateLong:
      'Works best for fiercely autonomous creatives, researchers, and founders who embrace flexible leases, evolving neighborhoods, and continuous reinvention.',
    pauseWhen:
      'If your highest priority right now is predictable routine, deep sleep stability, or traditional domestic permanence, a direct 0–80 km Uranus IC or ASC line may feel too restless.',
    angleGeometryNote: {
      MC: 'Uranus MC runs north–south at upper culmination, catalyzing bold career pivots, independent media, frontier technology, and reputations built on unmistakable originality.',
      IC: 'Uranus IC sits beneath the lower meridian, keeping home life fluid and unconventional—liberating after stagnation, yet resistant to static blueprints.',
      ASC: 'Uranus ASC curves along the eastern rising horizon, wiring daily movement with serendipity, candid autonomy, and refreshing breaks from routine.',
      DSC: 'Uranus DSC sweeps the western horizon, introducing brilliant outsiders and open-aired partnerships that refuse dull scripts.',
    },
  },
  Neptune: {
    ephemerisNote:
      'Computed via VSOP87 apparent geocentric Neptunian coordinates across its 165-year orbit. Neptune’s slow ecliptic drift yields graceful, long-arc horizon curves and serene meridians that highlight imaginative and coastal atmospheres across Earth.',
    archetypeEssay: [
      'Neptune lines dissolve hard industrial edges and turn up atmospheric wonder—color, acoustics, ocean fog, music, poetry, and intuitive resonance. Cities inside a tight Neptune corridor can feel almost cinematic: ordinary walks along twilight water spark musical motifs, visual compositions, or quiet spiritual relief from relentless productivity culture. Painters, composers, filmmakers, contemplative writers, and healers often trace their most evocative works back to a season spent beneath Neptune.',
      'In MapYourStars’ balanced scoring model, Neptune contributes thoughtfully to Peace (+12), Nomad wonder (+12), and poetic Love (+10), while carrying gentle caution weights in Career (−4) and Wealth (−4) because practical spreadsheets and sharp negotiation require conscious effort inside Neptunian fog. Keep written contracts, clear budgets, and grounded daily habits, and Neptune becomes pure creative grace rather than mirage.',
    ],
    affinities: { Career: -4, Love: 10, Wealth: -4, Peace: 12, Nomad: 12 },
    visitShort:
      'Sublime for coastal retreats, film or music immersion, meditation sabbaticals, and restoring visual wonder. Choose quiet neighborhoods near water or parks rather than high-noise commercial cores.',
    visitSeason:
      'Wonderful for completing an artistic album, novel, photography series, or contemplative healing season—just verify leases, itineraries, and invoices in clear writing beforehand.',
    relocateLong:
      'Rewarding long-term sanctuary for artists, mystics, and remote creatives who pair Neptune’s contemplative softness with crisp financial structure and trusted practical advisors.',
    pauseWhen:
      'Think twice before launching a cutthroat corporate turnaround or signing vague business partnerships directly on a tight Neptune MC or DSC line without thorough due diligence.',
    angleGeometryNote: {
      MC: 'Neptune MC descends vertically where Neptune stood overhead at birth, favoring film, sound, compassion-led work, and symbolic imagination over rigid corporate ladders.',
      IC: 'Neptune IC anchors quiet sea-fog serenity at the lower meridian, drawing you toward water, deep sleep, and unhurried private sanctuaries.',
      ASC: 'Neptune ASC sweeps the eastern rising curve, heightening empathy, artistic perception, and sensitivity to ambient light and urban noise alike.',
      DSC: 'Neptune DSC follows the western horizon, weaving tender, soulful encounters where clear reality checks keep devotion grounded and true.',
    },
  },
  Pluto: {
    ephemerisNote:
      'Computed via VSOP87/astrometric apparent geocentric Plutonian coordinates over its tilted 248-year orbit. Because Pluto’s orbital inclination reaches 17°, its declination can carry ASC and DSC curves into distinctive high-latitude bends.',
    archetypeEssay: [
      'Pluto lines are the deepest crucible in all of locational astrology—corridors of truth, concentrated power, psychological excavation, and irreversible shedding of outgrown skin. You do not arrive on a tight Pluto line to skate gently across surface small talk; within weeks, cosmetic habits, lukewarm compromises, and hidden power dynamics rise straight into daylight. What survives a Pluto chapter emerges stripped of illusion and remarkably strong.',
      'MapYourStars models Pluto with complete transparency: Career leverage (+12) and Wealth depth (+8) sit alongside Nomad intensity (+4), Love tension (−6), and the strongest Peace pressure weight (−14) in the catalog. Our Crucible Avoidance Map marks tight Pluto crossings inside 260 km explicitly so travelers know exactly when they are stepping into a transformative proving ground versus an everyday restorative sanctuary.',
    ],
    affinities: { Career: 12, Love: -6, Wealth: 8, Peace: -14, Nomad: 4 },
    visitShort:
      'Potent for deep investigative research, therapy intensives, strategic reinvention, or confronting a pivotal decision you have postponed for years. Keep stays purposeful and well-supported.',
    visitSeason:
      'Can catalyze radical creative or professional breakthroughs—especially along Pluto MC—when you consciously choose transformation and maintain strong trusted allies outside the pressure cooker.',
    relocateLong:
      'Reserved for chapters where you truly embrace high-stakes leadership, psychological depth, or total personal metamorphosis. Never relocate onto a tight Pluto IC or DSC blindly expecting light relaxation.',
    pauseWhen:
      'Steer clear of unbuffered 0–100 km Pluto crossings during fragile emotional recovery or whenever your primary goal is simple warmth, nervous-system calm, and gentle community ease.',
    angleGeometryNote: {
      MC: 'Pluto MC runs north–south at upper culmination, stripping away decorative titles until real leverage, research mastery, and transformative public authority take over.',
      IC: 'Pluto IC rests beneath the lower meridian, bringing buried ancestral or private scripts to the surface for honest closure and structural renewal.',
      ASC: 'Pluto ASC curves across the eastern horizon, concentrating personal presence and magnetism so rooms register your arrival before you utter a word.',
      DSC: 'Pluto DSC sweeps the western horizon, drawing intense, unforgettable relational mirrors that dissolve polite masks and demand fearless boundaries.',
    },
  },
  Chiron: {
    ephemerisNote:
      'Computed locally in JavaScript using published JPL/MPC J2000 Keplerian orbital elements for 2060 Chiron (a = 13.698 AU, e = 0.3792, i = 6.931°), solving Kepler’s equation M = E − e sin E, subtracting Earth’s heliocentric vector, and projecting into apparent equatorial (RA, Dec) via true obliquity.',
    archetypeEssay: [
      'Extending the classical ten-planet map to include Chiron transforms how travelers read emotional repair and earned wisdom across Earth. Astronomically orbiting between Saturn and Uranus, Chiron bridges structural discipline with liberating originality. Along a Chiron line, rehearsed armor softens: an old bruise or unspoken self-doubt may briefly surface, not to punish you, but so honest warmth, skilled mentoring, and real self-acceptance can finally mend what stayed frozen for years.',
      'Across MapYourStars’ five-dimension matrix, Chiron brings quiet restorative strength to Peace (+14) and authentic Love (+12), complemented by Nomad growth (+8), Career mentoring (+6), and modest Wealth (+2). Rather than chasing flashy spectacle, Chiron corridors reward clinicians, educators, writers, artists, and anyone ready to turn lived experience into grounded wisdom that steadies other people too.',
    ],
    affinities: { Career: 6, Love: 12, Wealth: 2, Peace: 14, Nomad: 8 },
    visitShort:
      'Deeply supportive for therapeutic retreats, mentoring workshops, somatic rest, or revisiting a life chapter with gentler eyes. Notice how disarming unpolished honesty feels in local conversations.',
    visitSeason:
      'An extraordinary three-to-six-month container for healing burnout, writing honestly about lived lessons, or apprenticing with a craftsperson or teacher whose candor changes your trajectory.',
    relocateLong:
      'A quietly luminous home base for healers, writers, counselors, and creatives who value depth, real community repair, and steady self-respect over status theater.',
    pauseWhen:
      'If you prefer to stay strictly in shiny surface networking without examining tender personal themes, a tight Chiron ASC or IC corridor may feel unexpectedly candid.',
    angleGeometryNote: {
      MC: 'Chiron MC runs north–south at upper culmination, turning hard-won personal lessons into credible public voice, teaching authority, and deeply trusted craft.',
      IC: 'Chiron IC rests at the lower meridian, bringing warm light to old private or family tenderness so home becomes a place of genuine somatic repair.',
      ASC: 'Chiron ASC curves across the eastern rising horizon, softening perfectionism and revealing how magnetic plain, unarmored presence really is.',
      DSC: 'Chiron DSC follows the western horizon, attracting candid peers, teachers, and partners who help loosen long-held relational armor as equals.',
    },
  },
  NorthNode: {
    ephemerisNote:
      'Computed locally in JavaScript via Jean Meeus’s Astronomical Algorithms (Chapter 47) True Ascending Lunar Node formula—combining mean nodal longitude with periodic solar and lunar perturbation terms on the ecliptic plane (β = 0°) and rotating directly to apparent equatorial (RA, Dec).',
    archetypeEssay: [
      'The True North Node is not a physical rocky body, yet its mathematical intersection of the Moon’s orbital path with the ecliptic carries one of the clearest directional pulls in locational astrology. Stepping inside a North Node corridor feels like standing at a hinge between who you have already mastered being and the uncharted chapter calling you forward. Familiar defaults loosen quickly; unfamiliar rooms, stretch invitations, and strangely timely introductions bend the arc of the next five years.',
      'In MapYourStars’ transparent scoring framework, the North Node delivers well-rounded forward momentum across Career (+16), Love (+14), Nomad discovery (+14), Wealth (+10), and Peace (+8). Because every North Node meridian stands opposite the South Node on the far side of Earth, traveling toward a North Node line feels invigoratingly stretch-oriented—rarely passive, often pivotal, and rich with allies who appear right on cue.',
    ],
    affinities: { Career: 16, Love: 14, Wealth: 10, Peace: 8, Nomad: 14 },
    visitShort:
      'Remarkable for crossroads trips, exploratory networking, fellowship interviews, or breaking out of comfortable repetition. Pay close attention to unexpected introductions that shift your five-year plan.',
    visitSeason:
      'A potent one-to-six-month bridge when pivoting careers, relocating continents, or testing an ambitious creative direction that sits just beyond your past résumé.',
    relocateLong:
      'Energizing multi-year anchor for people intentionally leaning into personal evolution, collaborative leadership, and chosen community rather than repeating yesterday’s playbook.',
    pauseWhen:
      'Because North Node corridors invite stretch rather than nostalgia, if you solely want cozy familiarity and zero growth edges for a month, combine a North Node trip with a brief Moon IC exhale.',
    angleGeometryNote: {
      MC: 'North Node MC marks the upper meridian of future vocation—pulling you past familiar credentials into stretch leadership rooms built for your next decade.',
      IC: 'North Node IC runs along the lower meridian, redefining chosen roots, domestic rhythm, and emotional grounding for the life you are growing into.',
      ASC: 'North Node ASC sweeps the eastern rising horizon, helping borrowed scripts fall away so a braver, self-directed identity steps forward cleanly.',
      DSC: 'North Node DSC curves along the western horizon, bringing pivotal allies, mentors, and partnerships that carry your trajectory farther than solo effort.',
    },
  },
};

const ORB_BAND_DESCRIPTIONS: Record<number, { zone: string; experience: string }> = {
  0: {
    zone: 'Exact core meridian / horizon',
    experience:
      'Maximum angular resonance (1.00 weight). Planetary themes sit right on the surface of daily routines, work, and street encounters.',
  },
  50: {
    zone: 'Inner peak corridor',
    experience:
      'Near-full strength (~95%). Virtually indistinguishable from a direct crossing across metropolitan suburbs and coastal basins.',
  },
  150: {
    zone: 'Active regional band',
    experience:
      'Clear, breathable influence (~62%). Strongly colors the city’s chapter without overpowering everyday habits or nearby secondary lines.',
  },
  250: {
    zone: 'Outer ambient echo',
    experience:
      'Gentle background tint (~19%). Felt subtly alongside relocated Whole-Sign house placements and regional latitude parans.',
  },
  350: {
    zone: 'Orb boundary (cutoff)',
    experience:
      'Smoothly tapers to 0.00 weight so distant meridians never distort city rankings with artificial noise.',
  },
};

const ANGLE_GUIDE_ANCHORS: Partial<Record<`${Planet}-${Angle}`, string>> = {
  'Jupiter-ASC': 'Read the Jupiter ASC (AC) rising line guide →',
  'Venus-DSC': 'Read the Venus DSC (DC) setting line guide →',
  'Sun-MC': 'Read the Sun MC (Midheaven) meridian guide →',
  'Saturn-IC': 'Read the Saturn IC (Imum Coeli) lower meridian guide →',
  'Pluto-MC': 'Read the Pluto MC (Midheaven) meridian guide →',
};

const PLANET_PAGE_CSS = `
  .mys-planet-hero-bar {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 14px;
  }

  .mys-planet-badge {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 5px 12px;
    border: 1px solid var(--ed-rule-strong);
    background-color: var(--ed-plate);
    font-size: 0.82rem;
    color: var(--ed-ink);
  }

  .mys-angle-card {
    background-color: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    padding: 24px 26px;
    margin-bottom: 20px;
  }

  .mys-angle-card__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 14px;
    flex-wrap: wrap;
    border-bottom: 1px solid var(--ed-rule-faint);
    padding-bottom: 12px;
    margin-bottom: 14px;
  }

  .mys-angle-card__guide-link {
    margin: -4px 0 14px;
    font-size: 0.94rem;
  }

  .mys-angle-card__guide-link a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    color: var(--ed-accent);
    font-weight: 600;
    text-decoration: underline;
    text-decoration-color: var(--ed-rule-strong);
    text-underline-offset: 4px;
    transition: color 0.16s ease, text-decoration-color 0.16s ease;
  }

  .mys-angle-card__guide-link a:hover {
    text-decoration-color: var(--ed-accent);
  }

  .mys-angle-card__guide-link a:focus-visible {
    outline: 2px solid var(--ed-accent);
    outline-offset: 3px;
  }

  .mys-matrix-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18px;
    margin-top: 22px;
  }

  .mys-matrix-cell {
    background-color: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    padding: 20px 22px;
  }

  .mys-faq-item {
    border-top: 1px solid var(--ed-rule);
    padding: 20px 0;
  }

  .mys-faq-item:last-child {
    border-bottom: 1px solid var(--ed-rule);
  }

  .mys-planet-links-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
    margin-top: 20px;
  }

  .mys-planet-link-chip {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 12px;
    background-color: var(--ed-plate);
    border: 1px solid var(--ed-rule);
    color: var(--ed-ink);
    text-decoration: none;
    font-size: 0.86rem;
    transition: border-color 0.16s ease, color 0.16s ease;
  }

  .mys-planet-link-chip:hover {
    border-color: var(--ed-accent);
    color: var(--ed-accent);
  }

  .mys-planet-link-chip--active {
    border-color: var(--ed-accent);
    background-color: var(--ed-surface-subtle);
    color: var(--ed-accent);
    font-weight: 600;
  }

  @media (max-width: 720px) {
    .mys-matrix-grid {
      grid-template-columns: 1fr;
    }
    .mys-planet-links-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
`;

export function PlanetLineGuidePage(props: PlanetLineGuidePageProps = {}) {
  const { theme } = props;
  const planet: Planet =
    props.planet ?? (props.slug ? SLUG_TO_PLANET[props.slug] : 'Sun');

  const palette = PLANET_COLORS[planet];
  const profile = PLANET_PROFILES[planet];
  const faqs = PLANET_FAQS[planet];

  const orbRows = useMemo(
    () =>
      [0, 50, 150, 250, 350].map((km) => {
        const w = orbWeight(km, ORB_MAX_KM);
        const info = ORB_BAND_DESCRIPTIONS[km];
        return {
          km,
          weight: w,
          pct: Math.round(w * 100),
          zone: info.zone,
          experience: info.experience,
        };
      }),
    [],
  );

  // Deterministic Rodden AA celebrity computation for this exact planet!
  const roddenExamples = useMemo(() => {
    const aaPresets = CELEBRITY_PRESETS.filter((p) => p.roddenRating === 'AA');
    const results: Array<{
      preset: (typeof CELEBRITY_PRESETS)[number];
      city: CityLocation;
      angle: Angle;
      distanceKm: number;
      orbPct: number;
      overallScore: number;
      topDim: Dimension;
      topDimScore: number;
      utcIso: string;
    }> = [];

    for (const preset of aaPresets) {
      const birthInput: BirthInput = {
        birthDate: preset.birthDate,
        birthTime: preset.birthTime,
        tz: preset.tz,
        lat: preset.lat,
        lon: preset.lon,
        city: preset.city,
        country: preset.country,
      };
      const chart = computeChartFromBirthInput(birthInput);
      const planetLines = chart.lines.filter((l) => l.planet === planet);
      const scored = scoreCities(chart.lines, CURATED_CITIES);
      const scoreById = new Map(scored.map((s) => [s.city.id, s]));

      let bestCity: CityLocation | null = null;
      let bestAngle: Angle = 'MC';
      let bestDist = Infinity;

      for (const city of CURATED_CITIES) {
        for (const line of planetLines) {
          const dist = distanceToLineKm(city.lat, city.lon, line);
          if (dist < bestDist) {
            bestDist = dist;
            bestCity = city;
            bestAngle = line.angle;
          }
        }
      }

      if (bestCity) {
        const cityScore = scoreById.get(bestCity.id);
        const topDimEntry = cityScore
          ? (Object.entries(cityScore.scores) as [Dimension, number][]).sort(
              (a, b) => b[1] - a[1],
            )[0]
          : (['Career', 50] as [Dimension, number]);

        results.push({
          preset,
          city: bestCity,
          angle: bestAngle,
          distanceKm: Number(bestDist.toFixed(1)),
          orbPct: Math.round(orbWeight(bestDist, ORB_MAX_KM) * 100),
          overallScore: cityScore?.overallScore ?? 50,
          topDim: topDimEntry[0],
          topDimScore: topDimEntry[1],
          utcIso: chart.timezone.utcIso.slice(0, 16).replace('T', ' ') + ' UTC',
        });
      }
    }

    results.sort((a, b) => a.distanceKm - b.distanceKm);
    return results;
  }, [planet]);

  const leadExample = roddenExamples[0];
  const scenario = SCENARIO_ROUTES.find(item => item.planet === planet);
  const guide = ANGLE_ROUTES.find(item => item.planet === planet);

  return (
    <div className="mys-mono-page" data-theme={theme}>
      <style>{EDITORIAL_THEME_CSS + PLANET_PAGE_CSS}</style>

      <main className="mys-mono-main">
        <article>
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '0.82rem',
              color: 'var(--ed-muted)',
              marginBottom: '18px',
              flexWrap: 'wrap',
            }}
          >
            <a href="/" style={{ color: 'var(--ed-muted)', textDecoration: 'none' }}>
              MapYourStars
            </a>
            <span aria-hidden="true">/</span>
            <a href="/lines/" style={{ color: 'var(--ed-muted)', textDecoration: 'none' }}>
              Planetary Lines
            </a>
            <span aria-hidden="true">/</span>
            <span aria-current="page" style={{ color: 'var(--ed-ink)' }}>
              {palette.label} Line
            </span>
          </nav>

          {/* Editorial Hero Header */}
          <header style={{ paddingBottom: '34px' }}>
            <div className="mys-planet-hero-bar">
              <span className="mys-planet-badge">
                <span
                  aria-hidden="true"
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '50%',
                    backgroundColor: palette.color,
                    display: 'inline-block',
                  }}
                />
                <span style={{ color: palette.color, fontSize: '1.05rem' }}>{palette.glyph}</span>
                <span>{palette.pigment}</span>
              </span>
              <span className="mys-mono-muted" style={{ fontSize: '0.84rem' }}>
                {palette.archetype} · 4 Angular Corridors (MC / IC / ASC / DSC)
              </span>
            </div>

            <h1>The {palette.label} Line in Astrocartography: MC, IC, ASC &amp; DSC Guide</h1>
            <p className="mys-mono-lead">
              A complete field monograph on living, traveling, and working beneath your{' '}
              <strong>{palette.label}</strong> meridians and horizon curves—covering all four
              angles, raised-cosine orb attenuation from 0 to {ORB_MAX_KM} km, a live Rodden AA
              chart calculation, and practical guidance on when to visit versus relocate.
            </p>

            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '20px' }}>
              <a href={`/?planet=${planet}`} className="mys-mono-btn-primary">
                <Globe size={15} aria-hidden="true" />
                Open My {palette.label} Lines on 3D Earth →
              </a>
              {scenario && (
                <a href={`${scenario.path}/`} className="mys-mono-btn-ghost">
                  {SCENARIO_GUIDES[scenario.path].headline}
                </a>
              )}
              {guide && (
                <a href={`${guide.path}/`} className="mys-mono-btn-ghost">
                  Read the {planet} {guide.angle} guide
                </a>
              )}
              <a href="/lines/" className="mys-mono-btn-ghost">
                <Compass size={15} aria-hidden="true" />
                All 48 Planetary Lines
              </a>
            </div>
          </header>

          {/* Section 1: Archetypal & Astronomical Profile */}
          <section className="mys-mono-section" aria-labelledby="profile-heading">
            <div className="mys-mono-prose">
              <h2 id="profile-heading">
                Astronomical mechanics and {palette.label.toLowerCase()} archetype
              </h2>
              <p>{profile.archetypeEssay[0]}</p>
              <p>{profile.archetypeEssay[1]}</p>
              <p className="mys-mono-muted" style={{ fontSize: '0.92rem' }}>
                <strong>Ephemeris method:</strong> {profile.ephemerisNote}
              </p>
            </div>

            <div className="mys-mono-table-wrap">
              <table className="mys-mono-table">
                <thead>
                  <tr>
                    <th>Dimension</th>
                    <th className="num">Base Affinity (0 km)</th>
                    <th>Role along {palette.label} corridors</th>
                  </tr>
                </thead>
                <tbody>
                  {DIMENSIONS.map((dim) => {
                    const val = profile.affinities[dim];
                    const roleNote =
                      val >= 18
                        ? 'Primary signature tailwind'
                        : val >= 10
                          ? 'Strong supportive resonance'
                          : val > 0
                            ? 'Subtle background accent'
                            : 'Active tension / requires deliberate pacing';
                    return (
                      <tr key={dim}>
                        <td style={{ fontWeight: 500 }}>{dim}</td>
                        <td
                          className="num"
                          style={{
                            color:
                              val < 0
                                ? 'var(--ed-negative)'
                                : val >= 18
                                  ? 'var(--ed-accent)'
                                  : 'var(--ed-ink)',
                          }}
                        >
                          {val > 0 ? `+${val}` : val}
                        </td>
                        <td className="mys-mono-muted">{roleNote}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Section 2: All 4 Angles Deep Dives */}
          <section className="mys-mono-section" aria-labelledby="angles-deep-heading">
            <div className="mys-mono-prose" style={{ marginBottom: '26px' }}>
              <h2 id="angles-deep-heading">
                All four {palette.label} angles: MC, IC, ASC, and DSC
              </h2>
              <p>
                Every {palette.label} line divides into two straight north–south meridians (
                <strong>MC</strong> and <strong>IC</strong>) and two sweeping horizon curves (
                <strong>ASC</strong> and <strong>DSC</strong>). Read the exact angle beneath a
                city before judging whether its tone belongs to public ambition, private sanctuary,
                personal vitality, or one-on-one partnership.
              </p>
            </div>

            {ANGLE_ORDER.map((angle) => {
              const interp = LINE_INTERPRETATIONS[`${planet}-${angle}`];
              const style = ANGLE_STYLES[angle];
              const angleGuide = ANGLE_ROUTES.find(
                (item) => item.planet === planet && item.angle === angle,
              );
              return (
                <div key={angle} className="mys-angle-card">
                  <div className="mys-angle-card__head">
                    <div>
                      <div
                        className="mys-mono-code"
                        style={{
                          display: 'inline-block',
                          marginBottom: '6px',
                          color: palette.color,
                        }}
                      >
                        {palette.glyph} {palette.label} {angle} · {style.label}
                      </div>
                      <h3 style={{ margin: 0 }}>
                        {interp.title}: &ldquo;{interp.theme}&rdquo;
                      </h3>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {interp.bestFor.map((dim) => (
                        <span key={dim} className="mys-mono-code">
                          {dim}
                        </span>
                      ))}
                    </div>
                  </div>

                  <p>{interp.energy}</p>
                  <p className="mys-mono-muted" style={{ fontSize: '0.92rem' }}>
                    <strong>Spatial geometry:</strong> {profile.angleGeometryNote[angle]}
                  </p>
                  {angleGuide && (
                    <p className="mys-angle-card__guide-link">
                      <a href={`${angleGuide.path}/`}>
                        {ANGLE_GUIDE_ANCHORS[`${planet}-${angle}`] ??
                          `Read the ${palette.label} ${angle} guide →`}
                      </a>
                    </p>
                  )}

                  <ul className="mys-mono-list" style={{ marginBottom: '14px' }}>
                    <li>
                      <strong>Lived ritual:</strong> {interp.opportunities[0]}
                    </li>
                    <li>
                      <strong>City cadence:</strong> {interp.opportunities[1]}
                    </li>
                  </ul>

                  <p
                    style={{
                      margin: 0,
                      paddingTop: '12px',
                      borderTop: '1px solid var(--ed-rule-faint)',
                      fontSize: '0.93rem',
                      color: 'var(--ed-muted)',
                    }}
                  >
                    <strong style={{ color: 'var(--ed-ink)' }}>Hold gently:</strong>{' '}
                    {interp.watchouts}
                  </p>
                </div>
              );
            })}
          </section>

          {/* Section 3: Raised-Cosine Orb Distance Decay Table */}
          <section className="mys-mono-section" aria-labelledby="orb-decay-heading">
            <div className="mys-mono-prose">
              <h2 id="orb-decay-heading">
                Orb distance decay for {palette.label} lines (0 to {ORB_MAX_KM} km)
              </h2>
              <p>
                Real metropolitan areas rarely sit at 0.0 km from a geometric line. MapYourStars
                evaluates the shortest spherical great-circle distance from every destination to
                your {palette.label} polylines and applies the smooth raised-cosine curve{' '}
                <code className="mys-mono-code">w(d) = 0.5 × (1 + cos(πd / {ORB_MAX_KM}))</code> so
                rankings stay continuous and transparent.
              </p>
            </div>

            <div className="mys-mono-table-wrap">
              <table className="mys-mono-table">
                <thead>
                  <tr>
                    <th className="num">Distance</th>
                    <th className="num">Orb Weight</th>
                    <th className="num">Strength</th>
                    <th>Corridor Band</th>
                    <th>How It Registers in Daily Life</th>
                  </tr>
                </thead>
                <tbody>
                  {orbRows.map((row) => (
                    <tr key={row.km}>
                      <td className="num">{row.km} km</td>
                      <td className="num">{row.weight.toFixed(2)}</td>
                      <td className="num" style={{ color: row.pct >= 50 ? 'var(--ed-accent)' : 'var(--ed-muted)' }}>
                        {row.pct}%
                      </td>
                      <td style={{ fontWeight: 500, whiteSpace: 'nowrap' }}>{row.zone}</td>
                      <td className="mys-mono-muted">{row.experience}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Section 4: Real Computed Rodden AA Celebrity Distance Example */}
          {leadExample && (
            <section className="mys-mono-section" aria-labelledby="rodden-example-heading">
              <div className="mys-mono-prose">
                <h2 id="rodden-example-heading">
                  Live Rodden AA chart calculation: {leadExample.preset.name}
                </h2>
                <p>
                  To show how a {palette.label} corridor looks on real coordinates rather than
                  abstract theory, our engine deterministically computed all 48 planetary lines and
                  scored all {CURATED_CITIES.length} curated global cities across our Rodden AA
                  documented public-archive charts.
                </p>
                <p>
                  In the chart of <strong>{leadExample.preset.name}</strong> (
                  <code className="mys-mono-code">Rodden {leadExample.preset.roddenRating}</code> ·{' '}
                  {leadExample.preset.birthDate} {leadExample.preset.birthTime},{' '}
                  {leadExample.preset.city} · resolved to{' '}
                  <code className="mys-mono-code">{leadExample.utcIso}</code>), the tightest
                  curated destination to their <strong>{palette.label}</strong> line is{' '}
                  <strong>
                    {leadExample.city.name}, {leadExample.city.country}
                  </strong>
                  —sitting just{' '}
                  <code className="mys-mono-code">{leadExample.distanceKm.toFixed(1)} km</code> from
                  their <strong>{palette.label} {leadExample.angle}</strong> line ({leadExample.orbPct}%
                  orb strength), yielding a composite resonance score of{' '}
                  <strong>{leadExample.overallScore}/100</strong> with peak affinity in{' '}
                  <strong>
                    {leadExample.topDim} ({leadExample.topDimScore})
                  </strong>
                  .
                </p>
              </div>

              <div className="mys-mono-table-wrap">
                <table className="mys-mono-table">
                  <thead>
                    <tr>
                      <th>Archive Chart (Rodden AA)</th>
                      <th>Closest Curated City</th>
                      <th>Active Line</th>
                      <th className="num">Distance</th>
                      <th className="num">Orb</th>
                      <th className="num">Overall</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roddenExamples.map((ex) => (
                      <tr key={ex.preset.id}>
                        <td>
                          <a
                            href={`/celebrities/${ex.preset.id}/`}
                            style={{ color: 'var(--ed-accent)', textDecoration: 'none', fontWeight: 500 }}
                          >
                            {ex.preset.name}
                          </a>{' '}
                          <span className="mys-mono-code">AA</span>
                        </td>
                        <td>
                          {ex.city.name},{' '}
                          <span className="mys-mono-muted">{ex.city.country}</span>
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {palette.glyph} {palette.label} {ex.angle}
                        </td>
                        <td className="num">{ex.distanceKm.toFixed(1)} km</td>
                        <td className="num">{ex.orbPct}%</td>
                        <td className="num">{ex.overallScore}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="mys-mono-muted" style={{ fontSize: '0.84rem', marginTop: '10px' }}>
                {PRESET_DISCLAIMER} Explore{' '}
                <a
                  href={`/celebrities/${leadExample.preset.id}/`}
                  style={{ color: 'var(--ed-accent)' }}
                >
                  {leadExample.preset.name}&rsquo;s complete archive breakdown
                </a>{' '}
                or{' '}
                <a
                  href={`/?preset=${leadExample.preset.id}`}
                  style={{ color: 'var(--ed-accent)' }}
                >
                  load their live 3D sky directly
                </a>
                .
              </p>
            </section>
          )}

          {/* Section 5: When to Visit vs. When to Relocate Matrix */}
          <section className="mys-mono-section" aria-labelledby="visit-relocate-heading">
            <div className="mys-mono-prose">
              <h2 id="visit-relocate-heading">
                When to visit vs. when to relocate on a {palette.label} line
              </h2>
              <p>
                A planetary corridor that feels exhilarating for a ten-day creative trip can register
                very differently across a three-year lease. Match your time horizon—and always pair
                your line check with a{' '}
                <a href="/relocation-chart-calculator/" style={{ color: 'var(--ed-accent)' }}>
                  relocated Whole-Sign chart
                </a>{' '}
                and ±15-minute birth-time audit.
              </p>
            </div>

            <div className="mys-matrix-grid">
              <div className="mys-matrix-cell">
                <div className="mys-mono-code" style={{ marginBottom: '8px' }}>
                  SHORT TRIP · 3–21 DAYS
                </div>
                <h3 style={{ fontSize: '1.15rem' }}>Targeted visit or creative reset</h3>
                <p style={{ margin: 0, fontSize: '0.93rem' }}>{profile.visitShort}</p>
              </div>

              <div className="mys-matrix-cell">
                <div className="mys-mono-code" style={{ marginBottom: '8px' }}>
                  SEASONAL CHAPTER · 1–6 MONTHS
                </div>
                <h3 style={{ fontSize: '1.15rem' }}>Sabbatical, remote quarter, or sprint</h3>
                <p style={{ margin: 0, fontSize: '0.93rem' }}>{profile.visitSeason}</p>
              </div>

              <div className="mys-matrix-cell">
                <div className="mys-mono-code" style={{ marginBottom: '8px' }}>
                  LONG-TERM RELOCATION · 1+ YEARS
                </div>
                <h3 style={{ fontSize: '1.15rem' }}>Permanent move or multi-year anchor</h3>
                <p style={{ margin: 0, fontSize: '0.93rem' }}>{profile.relocateLong}</p>
              </div>

              <div className="mys-matrix-cell">
                <div className="mys-mono-code" style={{ marginBottom: '8px', color: 'var(--ed-negative)' }}>
                  WHEN TO PAUSE
                </div>
                <h3 style={{ fontSize: '1.15rem' }}>Caution signals &amp; pacing check</h3>
                <p style={{ margin: 0, fontSize: '0.93rem' }}>{profile.pauseWhen}</p>
              </div>
            </div>
          </section>

          {/* Section 6: 5 Authentic FAQs (matching FAQPage JSON-LD verbatim) */}
          <section className="mys-mono-section" aria-labelledby="faq-heading">
            <div className="mys-mono-prose" style={{ marginBottom: '22px' }}>
              <h2 id="faq-heading">Frequently asked questions about the {palette.label} line</h2>
            </div>

            <div>
              {faqs.map((faq) => (
                <div key={faq.question} className="mys-faq-item">
                  <h3 style={{ fontSize: '1.16rem', marginBottom: '8px' }}>{faq.question}</h3>
                  <p style={{ margin: 0, maxWidth: '68ch' }}>{faq.answer}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Section 7: Cross-Links Across All 12 Planet Line Guides */}
          <section className="mys-mono-section" aria-labelledby="all-planets-heading">
            <h2 id="all-planets-heading" style={{ fontSize: '1.45rem' }}>
              Explore all 12 planetary line guides
            </h2>
            <p className="mys-mono-muted" style={{ fontSize: '0.92rem' }}>
              Compare how {palette.label} interacts with every other celestial body across all 48
              lines in MapYourStars.
            </p>
            <div className="mys-planet-links-grid">
              {PLANET_ORDER.map((p) => {
                const pal = PLANET_COLORS[p];
                const isCurrent = p === planet;
                return (
                  <a
                    key={p}
                    href={planetToRoute(p)}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={`mys-planet-link-chip ${
                      isCurrent ? 'mys-planet-link-chip--active' : ''
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        backgroundColor: pal.color,
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ color: pal.color }}>{pal.glyph}</span>
                    <span>{pal.label}</span>
                  </a>
                );
              })}
            </div>
          </section>

          {/* Bottom 1-Click 3D Earth CTA */}
          <div className="mys-mono-cta">
            <div style={{ maxWidth: '48ch' }}>
              <h2 style={{ fontSize: '1.65rem', marginBottom: '6px' }}>
                Trace your own {palette.label} lines on 3D Earth
              </h2>
              <p className="mys-mono-muted" style={{ margin: 0, fontSize: '0.94rem' }}>
                Isolate {palette.label} MC, IC, ASC, and DSC instantly on our interactive 3D globe,
                inspect exact city distances, and read your complimentary Chapter I monograph.
              </p>
            </div>
            <a href={`/?planet=${planet}`} className="mys-mono-btn-primary">
              <Sparkles size={15} aria-hidden="true" />
              Open My {palette.label} Lines on 3D Earth →
            </a>
          </div>
        </article>
      </main>

      <footer className="mys-mono-footer">
<div style={{display:"flex",gap:"1rem",flexWrap:"wrap"}}><a href="/terms/">Terms &amp; refunds</a> <a href="/privacy/">Privacy</a> <a href="mailto:hello@mapyourstars.com">Support</a></div>
        <span>
          © {new Date().getFullYear()} MapYourStars · Cultural self-reflection and deterministic
          locational astronomy.
        </span>
        <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap' }}>
          <a href="/lines/">All 48 Lines</a>
          <a href="/how-to-read-astrocartography-map/">Reading Guide</a>
          <a href="/relocation-chart-calculator/">Relocation Calculator</a>
          <a href="/celebrities/">Celebrities</a>
          <a href="/methodology/">Methodology</a>
        </div>
      </footer>
    </div>
  );
}

export default PlanetLineGuidePage;
