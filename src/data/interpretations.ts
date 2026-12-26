import type {
  Angle,
  CityScoreResult,
  Dimension,
  Planet,
  RelocatedDiffResult,
  ZodiacSign,
} from '../engine/types';
import {
  LIFE_LENS_PRESETS,
  type ChapterIntentId,
  type LifeLensId,
  type LifeLensPreset,
} from './lenses';

export { LIFE_LENS_PRESETS };
export type { ChapterIntentId, LifeLensId, LifeLensPreset };

export interface RelocatedShiftNarrative {
  headline: string;
  body: string;
}

export interface PastCityProofNarrative {
  headline: string;
  verdict: string;
  reflectionPrompt: string;
  toneLabel: string;
}

export interface LineInterpretation {
  /** Composite key `${planet}-${angle}`, e.g. 'Venus-MC' */
  id: string;
  planet: Planet;
  angle: Angle;
  /** Concise editorial title, e.g. 'Venus on the Midheaven' */
  title: string;
  /** Short evocative theme phrase */
  theme: string;
  /** Intimate, psychologically grounded reading anchored in lived city texture and geometry */
  energy: string;
  /** Two concrete, lived city-life rituals or moments */
  opportunities: [string, string];
  /** Empowering human agency, honest shadow edge, or micro-reflection question */
  watchouts: string;
  /** Primary life-focus affinities */
  bestFor: Dimension[];
}

export interface PlanetPaletteEntry {
  planet: Planet;
  /** Desaturated classical mineral hex color suited to dark observatory maps */
  color: string;
  /** Muted tint for badges, legends, and subtle highlights */
  tint: string;
  /** Mineral pigment name for editorial tooltips */
  pigment: string;
  /** Astronomical Unicode glyph */
  glyph: string;
  /** Concise symbolic motif */
  motif: string;
  /** Human-readable display label (e.g. 'North Node') */
  label: string;
  /** Editorial archetype subtitle */
  archetype: string;
}

export interface AngleStyleEntry {
  angle: Angle;
  label: string;
  shortLabel: string;
  /** Line-dasharray pattern (null = solid line) */
  dashArray: number[] | null;
  /** Line width multiplier relative to base stroke */
  widthScale: number;
  /** Classical compass/horizon meaning */
  description: string;
  /** Primary arena of experience */
  arena: string;
}

export const PLANET_ORDER: readonly Planet[] = [
  'Sun',
  'Moon',
  'Mercury',
  'Venus',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
  'Pluto',
  'Chiron',
  'NorthNode',
] as const;

export const ANGLE_ORDER: readonly Angle[] = ['MC', 'IC', 'ASC', 'DSC'] as const;

/**
 * Classical desaturated mineral palette designed for dark slate observatory maps.
 * Intentionally avoids harsh neon hues so overlapping lines remain legible and serene.
 */
export const PLANET_COLORS: Record<Planet, PlanetPaletteEntry> = {
  Sun: {
    planet: 'Sun',
    color: '#D4A857',
    tint: 'rgba(212, 168, 87, 0.16)',
    pigment: 'Antique Ochre Gold',
    glyph: '☉',
    motif: 'Vitality & visibility',
    label: 'Sun',
    archetype: 'Vitality & Unmistakable Presence',
  },
  Moon: {
    planet: 'Moon',
    color: '#C9CDD4',
    tint: 'rgba(201, 205, 212, 0.14)',
    pigment: 'Pearl Silver',
    glyph: '☽',
    motif: 'Belonging & pulse',
    label: 'Moon',
    archetype: 'Belonging & Emotional Rhythm',
  },
  Mercury: {
    planet: 'Mercury',
    color: '#7FB2B8',
    tint: 'rgba(127, 178, 184, 0.15)',
    pigment: 'Celadon Slate',
    glyph: '☿',
    motif: 'Voice & movement',
    label: 'Mercury',
    archetype: 'Voice, Wit & Live Exchange',
  },
  Venus: {
    planet: 'Venus',
    color: '#C98A95',
    tint: 'rgba(201, 138, 149, 0.16)',
    pigment: 'Dusty Rose Quartz',
    glyph: '♀',
    motif: 'Beauty & magnetism',
    label: 'Venus',
    archetype: 'Beauty, Ease & Magnetism',
  },
  Mars: {
    planet: 'Mars',
    color: '#B86A5E',
    tint: 'rgba(184, 106, 94, 0.16)',
    pigment: 'Burnt Terracotta',
    glyph: '♂',
    motif: 'Drive & nerve',
    label: 'Mars',
    archetype: 'Initiative, Nerve & Heat',
  },
  Jupiter: {
    planet: 'Jupiter',
    color: '#6E93B8',
    tint: 'rgba(110, 147, 184, 0.16)',
    pigment: 'Lapis Horizon',
    glyph: '♃',
    motif: 'Breadth & tailwind',
    label: 'Jupiter',
    archetype: 'Expansion, Luck & Open Sky',
  },
  Saturn: {
    planet: 'Saturn',
    color: '#8E939C',
    tint: 'rgba(142, 147, 156, 0.15)',
    pigment: 'Pewter Graphite',
    glyph: '♄',
    motif: 'Spine & endurance',
    label: 'Saturn',
    archetype: 'Spine, Mastery & Time',
  },
  Uranus: {
    planet: 'Uranus',
    color: '#6AA89E',
    tint: 'rgba(106, 168, 158, 0.15)',
    pigment: 'Oxidized Verdigris',
    glyph: '♅',
    motif: 'Originality & rupture',
    label: 'Uranus',
    archetype: 'Originality & Sudden Awakening',
  },
  Neptune: {
    planet: 'Neptune',
    color: '#8A86B5',
    tint: 'rgba(138, 134, 181, 0.16)',
    pigment: 'Twilight Amethyst',
    glyph: '♆',
    motif: 'Atmosphere & reverie',
    label: 'Neptune',
    archetype: 'Imagination, Fog & Wonder',
  },
  Pluto: {
    planet: 'Pluto',
    color: '#9B6E7B',
    tint: 'rgba(155, 110, 123, 0.16)',
    pigment: 'Aged Garnet',
    glyph: '♇',
    motif: 'Depth & alchemy',
    label: 'Pluto',
    archetype: 'Truth, Power & Shedding Skin',
  },
  Chiron: {
    planet: 'Chiron',
    color: '#D98C7A',
    tint: 'rgba(217, 140, 122, 0.16)',
    pigment: 'Warm Rose Copper',
    glyph: '⚷',
    motif: 'Honest repair',
    label: 'Chiron',
    archetype: 'Honest Repair & Earned Wisdom',
  },
  NorthNode: {
    planet: 'NorthNode',
    color: '#74C7B8',
    tint: 'rgba(116, 199, 184, 0.16)',
    pigment: 'Celestial Pearl Teal',
    glyph: '☊',
    motif: 'Calling & trajectory',
    label: 'North Node',
    archetype: 'Future Calling & Uncharted Pull',
  },
};

/**
 * Angle stroke conventions separating vertical meridian lines (MC/IC)
 * from curved horizon lines (ASC/DSC).
 */
export const ANGLE_STYLES: Record<Angle, AngleStyleEntry> = {
  MC: {
    angle: 'MC',
    label: 'Midheaven (MC)',
    shortLabel: 'MC',
    dashArray: null,
    widthScale: 1.15,
    description: 'Upper meridian line where the body reaches its highest point above the horizon.',
    arena: 'Calling, visibility, and what your name stands for',
  },
  IC: {
    angle: 'IC',
    label: 'Imum Coeli (IC)',
    shortLabel: 'IC',
    dashArray: [2, 2.5],
    widthScale: 1.0,
    description: 'Lower meridian line directly beneath the earth opposite the Midheaven.',
    arena: 'Home, memory, roots, and nervous-system exhale',
  },
  ASC: {
    angle: 'ASC',
    label: 'Ascendant (ASC)',
    shortLabel: 'ASC',
    dashArray: [6, 3],
    widthScale: 1.05,
    description: 'Eastern horizon curve where the body rises at the moment of birth.',
    arena: 'Presence, instinct, and how rooms feel you walk in',
  },
  DSC: {
    angle: 'DSC',
    label: 'Descendant (DSC)',
    shortLabel: 'DSC',
    dashArray: [8, 3, 2, 3],
    widthScale: 0.95,
    description: 'Western horizon curve where the body sets opposite the Ascendant.',
    arena: 'Love, mirrors, allies, and one-on-one magnetism',
  },
};

/**
 * 48 literary astrocartography readings (12 bodies × 4 angles) written with the
 * 4-Part Goosebumps Formula: unspoken mirror, lived city texture, exact angle
 * anchor, and empowering human agency.
 */
export const LINE_INTERPRETATIONS: Record<string, LineInterpretation> = {
  // === SUN ===
  'Sun-MC': {
    id: 'Sun-MC',
    planet: 'Sun',
    angle: 'MC',
    title: 'Sun on the Midheaven',
    theme: 'You stop shrinking to fit the room',
    energy:
      'You know how to dim your own ambition just enough to keep everyone else comfortable—and how much energy that costs. With the Sun crowning your Midheaven, hiding stops working: mornings here pull you toward visible stakes, rooms remember your name after one meeting, and the work you usually keep in drafts demands daylight.',
    opportunities: [
      'Pitch the project you kept polishing in private—decision-makers read your conviction before you finish the second slide.',
      'Claim a neighborhood routine where you are seen daily; visibility here compounds when you show up consistently.',
    ],
    watchouts:
      'Spotlight feels electric until you start measuring your worth by who noticed. Keep one morning ritual nobody sees so your pride stays anchored inside.',
    bestFor: ['Career', 'Wealth'],
  },
  'Sun-IC': {
    id: 'Sun-IC',
    planet: 'Sun',
    angle: 'IC',
    title: 'Sun on the Imum Coeli',
    theme: 'Warmth that switches on behind closed doors',
    energy:
      'Most cities ask what you produce; secretly, you are exhausted from turning every room into a stage. Here the Sun anchors directly beneath your lower meridian, pouring gold into private life—sunlit kitchens, late dinners with people who know your real laugh, and mornings where your self-respect needs zero external applause.',
    opportunities: [
      'Choose an apartment for its morning light rather than its postcode—your whole mood follows the warmth of your rooms.',
      'Host small tables and trace family stories; rooting deeply here refuels ambition better than any networking mixer.',
    ],
    watchouts:
      'Sanctuary can turn into a hiding place when comfort gets too cozy. Ask yourself whether you are resting here or avoiding a leap.',
    bestFor: ['Peace'],
  },
  'Sun-ASC': {
    id: 'Sun-ASC',
    planet: 'Sun',
    angle: 'ASC',
    title: 'Sun on the Ascendant',
    theme: 'Unfiltered morning voltage',
    energy:
      'Part of you is tired of translating yourself into a safer, smaller version just to get through the week. Along your rising Sun horizon, you step onto the pavement and your posture changes before the first espresso—decisions come quicker, strangers hold your gaze longer, and your appetite for life stops apologizing.',
    opportunities: [
      'Start the solo habit, notebook, or creative streak you kept postponing—your nerve runs hottest on arrival.',
      'Walk unfamiliar districts alone at sunrise and watch how fast confidence returns when you set the pace.',
    ],
    watchouts:
      'Radiating this much heat makes it easy to outpace the people beside you. Pause long enough to notice who is actually speaking back.',
    bestFor: ['Career', 'Nomad'],
  },
  'Sun-DSC': {
    id: 'Sun-DSC',
    planet: 'Sun',
    angle: 'DSC',
    title: 'Sun on the Descendant',
    theme: 'Seen clearly across the right table',
    energy:
      'You are used to carrying the warmth in a conversation and wondering when someone will finally match it. Where the Sun touches your western horizon, light arrives through the people who sit opposite you—collaborators who double your momentum, partners who make you feel unmistakable, and encounters that wake up parts of you that went dormant alone.',
    opportunities: [
      'Say yes to two-person projects, long dinners, and introductions that feel slightly brighter than your usual circle.',
      'Watch what thrills you in the people you meet here; they are mirroring capacities already waiting inside you.',
    ],
    watchouts:
      'Basking in someone else’s brightness can blur where your own desire ends. Keep a few fierce priorities that belong solely to you.',
    bestFor: ['Love', 'Career'],
  },

  // === MOON ===
  'Moon-MC': {
    id: 'Moon-MC',
    planet: 'Moon',
    angle: 'MC',
    title: 'Moon on the Midheaven',
    theme: 'Work that actually has a pulse',
    energy:
      'You have tried forcing yourself into sterile, buttoned-up roles and hated how hollow they felt by Thursday. With the Moon high on your Midheaven, your emotional radar becomes your public signature—streets, audiences, and clients respond when your work carries real human texture rather than polished armor.',
    opportunities: [
      'Build in hospitality, storytelling, community spaces, or care-driven ventures where empathy is the real currency.',
      'Track your monthly energy cycles when booking launches—your instincts read timing better than rigid spreadsheets here.',
    ],
    watchouts:
      'Absorbing the room’s approval or mood swings wears thin fast. Step offline before other people’s expectations masquerade as your own calling.',
    bestFor: ['Peace', 'Love'],
  },
  'Moon-IC': {
    id: 'Moon-IC',
    planet: 'Moon',
    angle: 'IC',
    title: 'Moon on the Imum Coeli',
    theme: 'Where your shoulders finally drop',
    energy:
      'You rarely realize how tightly you brace your body until a place invites you to stop bracing. With the Moon resting at your lower meridian, dusk hits differently here—side streets feel strangely familiar, cooking dinner becomes a ritual again, and water or trees pull your nervous system straight out of survival mode.',
    opportunities: [
      'Pick a leafy residential block near water, bakeries, or dusk promenades where everyday errands soften your pulse.',
      'Treat stays on this meridian as a deep exhale—repair your sleep, write down old memories, and let nostalgia breathe.',
    ],
    watchouts:
      'Belonging this soft can make leaving feel like heartbreak, even when a chapter is complete. Let tenderness anchor you without trapping you in the past.',
    bestFor: ['Peace', 'Love'],
  },
  'Moon-ASC': {
    id: 'Moon-ASC',
    planet: 'Moon',
    angle: 'ASC',
    title: 'Moon on the Ascendant',
    theme: 'Every street lands straight in the chest',
    energy:
      'You feel more than you admit, and in noisy places that sensitivity turns into fatigue. Along your rising Moon horizon, impressions land in vivid color—weather, light on brick, a stranger’s tone of voice—making you disarmingly approachable and tuning your intuition to an almost uncanny sharpness.',
    opportunities: [
      'Carry a camera or journal on dawn walks; you notice subtle moods and human details nobody else catches.',
      'Choose calm, uncluttered rooms to come home to so your open nervous system resets between crowded afternoons.',
    ],
    watchouts:
      'Walking around with the latch open means soaking up moods that were never yours. Ask at sundown: what am I carrying right now that belongs to the street, not me?',
    bestFor: ['Peace', 'Love'],
  },
  'Moon-DSC': {
    id: 'Moon-DSC',
    planet: 'Moon',
    angle: 'DSC',
    title: 'Moon on the Descendant',
    theme: 'Closeness without the usual wall',
    energy:
      'Part of you longs to be cared for without having to explain every bruise first. Where the Moon meets your western horizon, small talk drops away fast—meals stretch past midnight, strangers talk like old confidants, and relationships here show you what genuine emotional reciprocity feels like in real time.',
    opportunities: [
      'Trade crowded mixers for one-on-one dinners, kitchen talks, and reunions where honesty flows easily.',
      'Notice who makes your breath deepen when they walk in—and stop settling for company that leaves you guarded.',
    ],
    watchouts:
      'Caretaking comes so naturally here that your own needs can slip to the bottom of the list. Speak what you want plainly before resentment speaks for you.',
    bestFor: ['Love', 'Peace'],
  },

  // === MERCURY ===
  'Mercury-MC': {
    id: 'Mercury-MC',
    planet: 'Mercury',
    angle: 'MC',
    title: 'Mercury on the Midheaven',
    theme: 'Ideas that catch fire out loud',
    energy:
      'Your head moves twice as fast as most rooms, and staying silent to seem polite leaves you restless. With Mercury crossing your Midheaven, articulation turns into leverage—pitches land sharp, essays write themselves in corner cafés, and your reputation grows through the exact phrases and frameworks only you connect.',
    opportunities: [
      'Publish, teach, negotiate, or record talks while your editing ear is razor-sharp and timing clicks.',
      'Spend mornings in bookshops, lecture halls, or media districts where fast exchanges sharpen your edge.',
    ],
    watchouts:
      'Ten open tabs and back-to-back coffees scatter brilliance into noise. Guard two distraction-free hours daily for one idea worth finishing.',
    bestFor: ['Career', 'Nomad'],
  },
  'Mercury-IC': {
    id: 'Mercury-IC',
    planet: 'Mercury',
    angle: 'IC',
    title: 'Mercury on the Imum Coeli',
    theme: 'A private study with the window open',
    energy:
      'Noise drains your thinking faster than work ever does; sometimes you just need a desk, rain on glass, and zero interruptions. Here Mercury settles beneath your lower meridian, turning private space into a clear thinking chamber where scattered notes, family history, and half-formed manuscripts finally click into order.',
    opportunities: [
      'Claim a library table, independent bookshop, or sunlit desk at home to finish the long-form project you keep deferring.',
      'Re-read old journals here—the recurring question hidden across the last five years comes straight into focus.',
    ],
    watchouts:
      'A fast mind locked indoors quickly loops into over-analysis. Step outside and walk three miles whenever thoughts start eating their own tail.',
    bestFor: ['Peace', 'Nomad'],
  },
  'Mercury-ASC': {
    id: 'Mercury-ASC',
    planet: 'Mercury',
    angle: 'ASC',
    title: 'Mercury on the Ascendant',
    theme: 'You think fastest in motion',
    energy:
      'Staying in one stagnant loop dulls your edge until you barely recognize your own wit. Along your rising Mercury horizon, the moment the scenery shifts your mind snaps awake—transit maps feel intuitive, café banter sparks sudden breakthroughs, and a twenty-minute walk solves what stumped you for a month.',
    opportunities: [
      'Learn local idioms, ride unfamiliar tram lines, and follow side-street detours—serendipity speaks in overheard details here.',
      'Keep voice memos handy while walking; your clearest ideas arrive mid-stride, never staring at a blank wall.',
    ],
    watchouts:
      'Skimming from street to street can outrun actual feeling. Sit on one bench for twenty minutes without your phone and let the city catch up.',
    bestFor: ['Nomad', 'Career'],
  },
  'Mercury-DSC': {
    id: 'Mercury-DSC',
    planet: 'Mercury',
    angle: 'DSC',
    title: 'Mercury on the Descendant',
    theme: 'Minds that meet yours mid-sentence',
    energy:
      'Nothing feels lonelier than having to slow down every thought so it lands safely. Where Mercury touches your western horizon, mental sparks arrive wearing someone else’s voice—quick banter across café tables, bilingual debates, and collaborators who finish your sharpest sentences before you expect it.',
    opportunities: [
      'Join salons, language exchanges, or creative critiques where spirited back-and-forth unlocks blind spots.',
      'Write down the odd metaphors people hand you here; one passing remark can bend your whole next season.',
    ],
    watchouts:
      'Debating every feeling keeps intimacy at arm’s length. Let some moments stay tender without dissecting why they happened.',
    bestFor: ['Nomad', 'Love'],
  },

  // === VENUS ===
  'Venus-MC': {
    id: 'Venus-MC',
    planet: 'Venus',
    angle: 'MC',
    title: 'Venus on the Midheaven',
    theme: 'Where taste opens doors faster than hustle',
    energy:
      'You have been told success has to look strained and joyless—and part of you stopped believing it. With Venus crowning your Midheaven, proportion, charm, and aesthetic instinct become real public authority: rooms soften when you enter, creative work attracts patronage, and your name links naturally to beauty and ease.',
    opportunities: [
      'Put your most refined portfolio, studio work, or hosting style in front of audiences who reward originality and taste.',
      'Study local color palettes, architecture, and design houses—they sharpen your signature faster than any course.',
    ],
    watchouts:
      'Keeping every room charmed can make you swallow the honest critique your work needs. Warmth and candor belong in the same sentence.',
    bestFor: ['Career', 'Love', 'Wealth'],
  },
  'Venus-IC': {
    id: 'Venus-IC',
    planet: 'Venus',
    angle: 'IC',
    title: 'Venus on the Imum Coeli',
    theme: 'Mornings too lovely to rush',
    energy:
      'You spend so much of life postponing pleasure until the checklist ends—and the checklist never ends. With Venus anchored at your lower meridian, beauty migrates straight into private life: flowers on the kitchen table, warm lamp glow on stone walls, and evenings that remind you what living feels like when nothing is rushed.',
    opportunities: [
      'Wander weekend ceramic markets, botanical glasshouses, and neighborhood bakeries that turn daily chores into small rituals.',
      'Invite two people you genuinely adore over for a simple meal; private hospitality is pure gold along this meridian.',
    ],
    watchouts:
      'Sweet comfort can lull ambition into permanent Sunday afternoon. Pair indulgence with one brisk commitment that keeps your blood moving.',
    bestFor: ['Peace', 'Love'],
  },
  'Venus-ASC': {
    id: 'Venus-ASC',
    planet: 'Venus',
    angle: 'ASC',
    title: 'Venus on the Ascendant',
    theme: 'Your armor drops without trying',
    energy:
      'You are so used to bracing for friction that real ease catches you off guard. Along your rising Venus horizon, the city meets you halfway—light hits your face softer, strangers smile without agenda, your personal style clicks into place, and magnetism arrives the exact second you stop auditioning for it.',
    opportunities: [
      'Dress for delight, wander into gallery openings or live music, and let pleasure steer a few afternoons with zero agenda.',
      'Notice how differently rooms respond when you arrive relaxed rather than over-prepared.',
    ],
    watchouts:
      'Pleasantness can disguise a boundary you actually need to draw. Being kind never requires saying yes to what quietly drains you.',
    bestFor: ['Love', 'Peace'],
  },
  'Venus-DSC': {
    id: 'Venus-DSC',
    planet: 'Venus',
    angle: 'DSC',
    title: 'Venus on the Descendant',
    theme: 'Here, you stop auditioning to be liked',
    energy:
      'You know the exhaustion of doing 80% of the emotional lifting and calling it chemistry. Where Venus meets your western horizon, the chronic strain of proving your worth loosens—warmth arrives unforced, collaborations hum without ego, and love finds you while you are simply living, not chasing.',
    opportunities: [
      'Say yes to shared dinners, museum afternoons, and creative partnerships built on mutual delight rather than obligation.',
      'Let yourself be met halfway—pay attention to people here whose generosity needs no performance from you.',
    ],
    watchouts:
      'Ease can make you romanticize people who only match the scenery. Let ordinary Tuesdays—not just sunset dinners—tell you who is real.',
    bestFor: ['Love', 'Peace'],
  },

  // === MARS ===
  'Mars-MC': {
    id: 'Mars-MC',
    planet: 'Mars',
    angle: 'MC',
    title: 'Mars on the Midheaven',
    theme: 'Ambition with the safety catch off',
    energy:
      'Playing nice while watching slower people claim the lane you built drives you up the wall. With Mars blazing on your Midheaven, hesitation burns off fast—you can ship a year’s work in a single quarter, rivals push your edge sharper, and decisive leadership replaces polite waiting.',
    opportunities: [
      'Bring a demanding build, launch, or physical goal with a hard finish line—this meridian turns adrenaline into proof.',
      'Negotiate directly and claim credit cleanly; timidity gets drowned out along this longitude.',
    ],
    watchouts:
      'Running at redline turns collaborators into obstacles. Ask before firing off that sharp reply: am I fighting for the work, or just feeding the rush?',
    bestFor: ['Career'],
  },
  'Mars-IC': {
    id: 'Mars-IC',
    planet: 'Mars',
    angle: 'IC',
    title: 'Mars on the Imum Coeli',
    theme: 'Great for momentum. Brutal for rest.',
    energy:
      'Part of you craves stillness, yet the second you sit still too long, old frustrations rattle the floorboards. With Mars cutting beneath your lower meridian, even peaceful apartments can feel strangely wired—pushing you to remodel rooms, hike steep hills at dawn, and break stale domestic habits you outgrew years ago.',
    opportunities: [
      'Give the heat a real outlet: coastal runs, boxing, cold plunges, or tearing into a bold physical renovation.',
      'Name the old family pattern or cramped living arrangement you have been tolerating—you finally have the nerve to change it.',
    ],
    watchouts:
      'Unspent friction turns small household annoyances into brushfires. Visit here for a fierce reset; think twice before signing a two-year lease without real decompression.',
    bestFor: ['Nomad'],
  },
  'Mars-ASC': {
    id: 'Mars-ASC',
    planet: 'Mars',
    angle: 'ASC',
    title: 'Mars on the Ascendant',
    theme: 'Courage hits before doubt wakes up',
    energy:
      'Overthinking has stolen more openings from you than failure ever has. Along your rising Mars horizon, your stride quickens the morning you arrive—body and voice align cleanly, awkward hesitation drops off, and unfamiliar terrain feels like an invitation to move rather than analyze.',
    opportunities: [
      'Book active mornings—steep trails, lap pools, movement studios—so raw voltage sharpens into steady clarity.',
      'Have the candid conversation or make the bold first move you spent six months rehearsing.',
    ],
    watchouts:
      'Moving this fast makes slow queues and subtle cues feel maddening. Take one full breath before answering so boldness stays magnetic instead of bruising.',
    bestFor: ['Career', 'Nomad'],
  },
  'Mars-DSC': {
    id: 'Mars-DSC',
    planet: 'Mars',
    angle: 'DSC',
    title: 'Mars on the Descendant',
    theme: 'Chemistry and friction on the same wire',
    energy:
      'Polite, lukewarm company puts you straight to sleep—yet intense people test every boundary you own. Where Mars meets your western horizon, encounters drop the diplomatic script fast: magnetic partners, blunt debates, and fierce collaborators wake up your backbone and refuse to let you stay passive.',
    opportunities: [
      'Pair up with athletes, founders, or sparring partners who push your ceiling without flinching.',
      'Watch how your body reacts to direct pushback here—it reveals exactly where your boundaries hold and where they cave.',
    ],
    watchouts:
      'Not every spark needs to turn into a duel. Humor and clear terms keep passion thrilling instead of turning dinner into a battlefield.',
    bestFor: ['Love', 'Career'],
  },

  // === JUPITER ===
  'Jupiter-MC': {
    id: 'Jupiter-MC',
    planet: 'Jupiter',
    angle: 'MC',
    title: 'Jupiter on the Midheaven',
    theme: 'Outgrowing every local ceiling',
    energy:
      'You have spent years trimming your ambitions to fit rooms that were already two sizes too small. With Jupiter crowning your Midheaven, horizons blow wide open—international doors, generous mentors, and lucky timing meet your preparation halfway, turning private potential into visible scale.',
    opportunities: [
      'Step onto bigger stages—conferences, publishing, cross-border ventures, or pitches you assumed were two years premature.',
      'Zoom out from nitpicking tiny flaws and sketch the five-year arc you would choose if luck were already on your side.',
    ],
    watchouts:
      'When every door opens at once, saying yes to all of them breaks your calendar. Keep hard margins so abundance compounds instead of scattering.',
    bestFor: ['Career', 'Wealth', 'Nomad'],
  },
  'Jupiter-IC': {
    id: 'Jupiter-IC',
    planet: 'Jupiter',
    angle: 'IC',
    title: 'Jupiter on the Imum Coeli',
    theme: 'High ceilings and room to breathe big',
    energy:
      'Scarcity sneaks into your chest even when the numbers say you are safe. With Jupiter resting beneath your lower meridian, home expands in feeling and scale—open terraces, generous light, long tables full of laughter, and a sudden inner conviction that life actually has room for you to exhale.',
    opportunities: [
      'Seek airy quarters near wide parks, sea views, or historic courtyards that physically mirror spaciousness.',
      'Invest in long-term sanctuary, family roots, or property plans—generosity here multiplies inward and outward.',
    ],
    watchouts:
      'Assuming good fortune maintains itself invites careless drift. Tend the ordinary details that keep a generous floor sturdy.',
    bestFor: ['Peace', 'Wealth'],
  },
  'Jupiter-ASC': {
    id: 'Jupiter-ASC',
    planet: 'Jupiter',
    angle: 'ASC',
    title: 'Jupiter on the Ascendant',
    theme: 'Strangers hand you open doors',
    energy:
      'Sometimes you forget how good life feels when you aren’t bracing for the next catch. Along your rising Jupiter horizon, gravity lightens—humor comes easily, strangers offer unexpected introductions, and stepping off the train feels like walking straight into a tailwind.',
    opportunities: [
      'Follow spontaneous invitations, regional rail leaps, and unfamiliar cuisines—serendipity rewards an open stride here.',
      'Write down big philosophical or business bets while optimism runs clear and uncramped.',
    ],
    watchouts:
      'Buoyant confidence can skim past fine print and budgets. Double-check the logistics once, then enjoy the ride.',
    bestFor: ['Nomad', 'Wealth', 'Career'],
  },
  'Jupiter-DSC': {
    id: 'Jupiter-DSC',
    planet: 'Jupiter',
    angle: 'DSC',
    title: 'Jupiter on the Descendant',
    theme: 'Allies who double your horizon',
    energy:
      'You are used to carrying the vision alone and wondering why growth feels so heavy. Where Jupiter touches your western horizon, abundance arrives through people—worldly partners, generous patrons, and chance meetings over long meals that expand your entire map in a single evening.',
    opportunities: [
      'Collaborate across borders with teachers, founders, or travelers whose worldview stretches yours immediately.',
      'Share credit freely and host generous gatherings—reciprocity turns small introductions into lifelong bridges here.',
    ],
    watchouts:
      'Warm enthusiasm makes it easy to over-promise on a high note. Only commit what you can deliver on a rainy Wednesday.',
    bestFor: ['Love', 'Wealth', 'Nomad'],
  },

  // === SATURN ===
  'Saturn-MC': {
    id: 'Saturn-MC',
    planet: 'Saturn',
    angle: 'MC',
    title: 'Saturn on the Midheaven',
    theme: 'Nothing comes free—only what endures',
    energy:
      'You secretly suspect easy wins never really stick, yet carrying everything alone gets brutal. With Saturn holding your Midheaven, shortcuts stop working overnight—this longitude strips away fluff and tests what you can build when nobody is clapping, forging real authority no trend can take away.',
    opportunities: [
      'Commit to the demanding body of work, license, or structural build that needs steel, patience, and zero hype.',
      'Walk historic stone quarters as a reminder: what outlives a decade never looks effortless in year one.',
    ],
    watchouts:
      'Relentless standards turn into self-punishment the moment you forget to rest. Ask yourself: am I building mastery here, or trying to earn permission to exist?',
    bestFor: ['Career'],
  },
  'Saturn-IC': {
    id: 'Saturn-IC',
    planet: 'Saturn',
    angle: 'IC',
    title: 'Saturn on the Imum Coeli',
    theme: 'Home built from stone, never handed out',
    energy:
      'Belonging has rarely arrived wrapped in ribbon for you; you have learned to rely on your own walls. With Saturn anchored beneath your lower meridian, solitude comes fast and old family obligations echo louder—yet strip away the clutter, and you discover how unshakable a foundation you can lay by hand.',
    opportunities: [
      'Edit possessions, habits, and obligations down to the bone until daily life rests strictly on what holds weight.',
      'Spend time in mountain stone towns or winter light where resilience feels clean rather than bleak.',
    ],
    watchouts:
      'Self-reliance hardens into lonely armor before you notice. Schedule warm, recurring human dinners so solitude stays chosen, not permanent.',
    bestFor: ['Peace'],
  },
  'Saturn-ASC': {
    id: 'Saturn-ASC',
    planet: 'Saturn',
    angle: 'ASC',
    title: 'Saturn on the Ascendant',
    theme: 'Shortcuts vanish; your spine steps forward',
    energy:
      'Part of you hates being underestimated, yet constant self-policing leaves you stiff. Along your rising Saturn horizon, rooms take you seriously immediately—fluff evaporates, routines snap into crisp discipline, and the version of yourself you kept postponing finally takes the chair.',
    opportunities: [
      'Anchor your week with simple, repeatable pillars—early walks, focused morning blocks, real sleep—and watch stamina multiply.',
      'Choose three priorities instead of twelve; executing cleanly here builds lasting self-respect.',
    ],
    watchouts:
      'Guarding against every flaw kills joy before it starts. Keep one messy hobby where nobody grades the outcome.',
    bestFor: ['Career'],
  },
  'Saturn-DSC': {
    id: 'Saturn-DSC',
    planet: 'Saturn',
    angle: 'DSC',
    title: 'Saturn on the Descendant',
    theme: 'Love measured in winter, not promises',
    energy:
      'Flaky charm wears out your patience in five minutes; you want people whose word actually means something. Where Saturn meets your western horizon, casual flings cool quickly while serious commitments get stress-tested early—leaving only partners and mentors who show up when it counts.',
    opportunities: [
      'Invest in long-arc friendships, mentors, and partnerships founded on clear agreements and mutual reliability.',
      'Pay attention to who keeps small promises here; character shows up in punctuality and follow-through.',
    ],
    watchouts:
      'Protecting yourself behind high standards can look like a closed door. Say the warm thing out loud to the people who have already earned your trust.',
    bestFor: ['Love', 'Career'],
  },

  // === URANUS ===
  'Uranus-MC': {
    id: 'Uranus-MC',
    planet: 'Uranus',
    angle: 'MC',
    title: 'Uranus on the Midheaven',
    theme: 'Breaking out of a borrowed career',
    energy:
      'Wearing a conventional title you already outgrew feels like breathing through a straw. With Uranus electrifying your Midheaven, predictable ladders break open—sudden pivots, eccentric opportunities, and original formats pull you off the safe track into work that finally looks like your actual brain.',
    opportunities: [
      'Step into indie labs, experimental studios, or unconventional rooms where questioning the status quo is the whole point.',
      'Ship the strange prototype before committees sand every original edge off it.',
    ],
    watchouts:
      'Torching a path just because boredom hit wastes hard-earned momentum. Keep one steady anchor while you rewire the rest.',
    bestFor: ['Nomad', 'Career'],
  },
  'Uranus-IC': {
    id: 'Uranus-IC',
    planet: 'Uranus',
    angle: 'IC',
    title: 'Uranus on the Imum Coeli',
    theme: 'Home without anyone else’s blueprint',
    energy:
      'You crave roots and bolt the second roots start feeling like a cage. With Uranus wired beneath your lower meridian, domestic life refuses standard scripts—shorter leases, surprising housemates, or sudden moves shake loose inherited expectations until home finally matches your real rhythm.',
    opportunities: [
      'Test flexible stays, modular studios, or unconventional neighborhoods that leave breathing room around your calendar.',
      'Ask which family script about how life is supposed to look no longer belongs to you—and set it down.',
    ],
    watchouts:
      'Constant uprooting frays the nervous system even when you chose it. Build portable rituals—same mug, same morning walk—so freedom stays grounded.',
    bestFor: ['Nomad'],
  },
  'Uranus-ASC': {
    id: 'Uranus-ASC',
    planet: 'Uranus',
    angle: 'ASC',
    title: 'Uranus on the Ascendant',
    theme: 'Electric air and broken scripts',
    energy:
      'You feel half-asleep when every Tuesday looks identical to the last fifty. Along your rising Uranus horizon, predictability snaps open on arrival—detours turn into breakthroughs, personal style gets bolder overnight, and your nervous system wakes up hungry for originality.',
    opportunities: [
      'Leave unscheduled blocks in your week for back-alley studios, odd exhibitions, and conversations you could never have planned.',
      'Experiment with a fresh medium or look purely to see what happens when habit stops driving.',
    ],
    watchouts:
      'Running on adrenaline and novelty burns sleep fast. Real meals and grounded friends keep lightning inspiring instead of erratic.',
    bestFor: ['Nomad'],
  },
  'Uranus-DSC': {
    id: 'Uranus-DSC',
    planet: 'Uranus',
    angle: 'DSC',
    title: 'Uranus on the Descendant',
    theme: 'Originals who jolt your map awake',
    energy:
      'Predictable dinners make you glance at the exit; you want people who surprise your mind. Where Uranus crosses your western horizon, magnetic outsiders enter sideways—thinkers, travelers, and rebels who shatter stale agreements and show you how much freer connection can feel.',
    opportunities: [
      'Seek cross-disciplinary salons, late-night studios, and alliances with people completely outside your usual bubble.',
      'Build relationships that celebrate air and autonomy alongside fierce mutual loyalty.',
    ],
    watchouts:
      'Mistaking chaos for chemistry leaves you dizzy. Name what kind of freedom—and reliability—you both actually mean from week one.',
    bestFor: ['Nomad', 'Love'],
  },

  // === NEPTUNE ===
  'Neptune-MC': {
    id: 'Neptune-MC',
    planet: 'Neptune',
    angle: 'MC',
    title: 'Neptune on the Midheaven',
    theme: 'Work that speaks like cinema',
    energy:
      'Rigid spreadsheets and corporate buzzwords make your spirit go flat in an hour. With Neptune misting over your Midheaven, vocation blurs into imagination—cinema, sound, photography, design, and humane work thrive here because audiences feel what you mean beneath literal slogans.',
    opportunities: [
      'Follow artistic hunches, film houses, and atmospheric spaces where emotion carries farther than hard sales.',
      'Let creative visions steep before forcing premature metrics onto them.',
    ],
    watchouts:
      'Haze around money and timelines creates real headaches fast. Dream wide open, then put every fee, date, and deliverable in plain ink.',
    bestFor: ['Peace'],
  },
  'Neptune-IC': {
    id: 'Neptune-IC',
    planet: 'Neptune',
    angle: 'IC',
    title: 'Neptune on the Imum Coeli',
    theme: 'Sea fog, lamplight, and deep exhale',
    energy:
      'Speed has been grinding down your edges for longer than you admitted. With Neptune anchored beneath your lower meridian, reality softens around the corners—coastal fog, twilight water, and candlelit rooms pull you into deep sleep, vivid dreams, and rare stretches where silence feels physical.',
    opportunities: [
      'Stay near harbors, sea cliffs, or botanical gardens where dusk walks slow your pulse immediately.',
      'Use stays here to mend burnout, listen to music without multitasking, and remember what stillness tastes like.',
    ],
    watchouts:
      'Drifting feels heavenly until unpaid errands pile up by the door. Pair dreamy evenings with one crisp, grounded morning chore.',
    bestFor: ['Peace'],
  },
  'Neptune-ASC': {
    id: 'Neptune-ASC',
    planet: 'Neptune',
    angle: 'ASC',
    title: 'Neptune on the Ascendant',
    theme: 'High-definition twilight radar',
    energy:
      'You walk through crowds catching undercurrents nobody else mentions—and sometimes wonder why you feel drained by noon. Along your rising Neptune horizon, color, melody, and atmosphere register twice as vividly, turning everyday walks into cinema while making your outer shell unusually porous.',
    opportunities: [
      'Bring a sketchbook, field recorder, or camera out at dawn when streets glow hushed and surreal.',
      'Alternate vibrant afternoons with deliberate solo recovery near water or greenery.',
    ],
    watchouts:
      'Porous boundaries absorb ambient stress like a sponge. Check in before dinner: is this heaviness mine, or did I pick it up two blocks ago?',
    bestFor: ['Peace'],
  },
  'Neptune-DSC': {
    id: 'Neptune-DSC',
    planet: 'Neptune',
    angle: 'DSC',
    title: 'Neptune on the Descendant',
    theme: 'Unspoken tenderness—and clear eyes',
    energy:
      'Part of you still hopes someone will understand you without a single word needing translation. Where Neptune meets your western horizon, encounters feel poetic and forgiving—shared concerts, waterfront silences, and soulful pull that melts ordinary defenses fast.',
    opportunities: [
      'Share music, cinema, and twilight walks with people who treasure depth without rushing to label everything.',
      'Notice how longing colors first impressions—and let curiosity stay awake alongside wonder.',
    ],
    watchouts:
      'Falling for potential instead of the person standing in front of you hurts every time. Watch actions across ordinary weeks, not just magical first nights.',
    bestFor: ['Love', 'Peace'],
  },

  // === PLUTO ===
  'Pluto-MC': {
    id: 'Pluto-MC',
    planet: 'Pluto',
    angle: 'MC',
    title: 'Pluto on the Midheaven',
    theme: 'Surface titles burn off fast',
    energy:
      'You are done pretending small, safe prestige satisfies you. With Pluto locking onto your Midheaven, cosmetic careers lose their shine overnight—power dynamics sit close to the surface, stripping away borrowed status until only undeniable substance and real leverage remain.',
    opportunities: [
      'Pour focus into investigative work, psychology, strategy, or deep structural reinvention where truth carries weight.',
      'Study cities here that rebuilt themselves from ashes; their architecture mirrors the exact spine you are forging.',
    ],
    watchouts:
      'All-or-nothing focus turns minor friction into turf wars. Choose the two battles that genuinely change your decade and laugh off the rest.',
    bestFor: ['Career'],
  },
  'Pluto-IC': {
    id: 'Pluto-IC',
    planet: 'Pluto',
    angle: 'IC',
    title: 'Pluto on the Imum Coeli',
    theme: 'Old ghosts unpack before you do',
    energy:
      'Moving across the world rarely erases what you packed inside your ribs. With Pluto rooted beneath your lower meridian, buried family scripts and unfinished chapters surface cleanly—not to punish you, but to clear an outdated life so a far truer home can finally take root.',
    opportunities: [
      'Wander layered historic quarters, ancient stone ruins, and deep archives that honor time, grief, and rebirth.',
      'Write honestly about the private loyalties ready to retire; releasing them here creates startling physical relief.',
    ],
    watchouts:
      'Digging too long in the dark narrows daylight. Balance intense inner chapters with sunlight, sweat, and friends who make you laugh out loud.',
    bestFor: ['Peace'],
  },
  'Pluto-ASC': {
    id: 'Pluto-ASC',
    planet: 'Pluto',
    angle: 'ASC',
    title: 'Pluto on the Ascendant',
    theme: 'Rooms feel you before you speak',
    energy:
      'You have noticed people react strongly to you even when you barely say hello—and sometimes you shrink to avoid the charge. Along your rising Pluto horizon, your presence turns unmistakable: small talk evaporates, your lie-detector hits 100%, and every move strips away an old skin you already outlived.',
    opportunities: [
      'Walk unfamiliar cities as a razor-sharp observer, reading the real power and history beneath polished storefronts.',
      'Channel intense concentration into a clean physical, creative, or personal reset—half-measures have no grip here.',
    ],
    watchouts:
      'Hyper-vigilance reads as armor before anyone gets close. Let one warm gesture through without giving up your depth.',
    bestFor: ['Nomad'],
  },
  'Pluto-DSC': {
    id: 'Pluto-DSC',
    planet: 'Pluto',
    angle: 'DSC',
    title: 'Pluto on the Descendant',
    theme: 'Relationships don’t stay polite for long',
    energy:
      'Polite surface bonds bore you within a week, yet real depth feels like handing someone a match. Where Pluto touches your western horizon, encounters bypass small talk completely—magnetic mirrors expose what you keep guarded, forging unforgettable loyalties or clean, overdue endings.',
    opportunities: [
      'Trade sprawling networking mixers for intense one-on-one conversations where truth is actually welcome.',
      'Let strong reactions to other people here illuminate the unspoken convictions driving your own choices.',
    ],
    watchouts:
      'Control games drain the very intimacy you crave. Hold clear boundaries without turning every disagreement into a power struggle.',
    bestFor: ['Love'],
  },

  // === CHIRON ===
  'Chiron-MC': {
    id: 'Chiron-MC',
    planet: 'Chiron',
    angle: 'MC',
    title: 'Chiron on the Midheaven',
    theme: 'Where scars turn into real authority',
    energy:
      'Part of you still worries that the chapters that bruised you disqualify you from leading. With Chiron high on your Midheaven, the exact reverse happens—polished perfection leaves rooms cold, while your hard-won honesty becomes the voice people trust most when stakes feel real.',
    opportunities: [
      'Teach, mentor, or publish the real lessons you paid for—candor earns deeper respect here than bulletproof branding ever could.',
      'Seek studios, clinics, or civic workshops built around repair, mastery, and humane leadership.',
    ],
    watchouts:
      'Old imposter static flares right before you step onto a bigger stage. Remember: tenderness is depth of field, never a crack in your competence.',
    bestFor: ['Career', 'Peace'],
  },
  'Chiron-IC': {
    id: 'Chiron-IC',
    planet: 'Chiron',
    angle: 'IC',
    title: 'Chiron on the Imum Coeli',
    theme: 'An old ache softens into sanctuary',
    energy:
      'You learned early how to carry private hurt neatly so nobody noticed the weight. With Chiron resting beneath your lower meridian, old domestic memories surface without sharp teeth—sunlit courtyards, warm baths, and steady neighborhood rhythms loosen knots you thought were permanent.',
    opportunities: [
      'Stay in calm residential streets near thermal waters, gardens, or morning sun where your body can finally unclench.',
      'Write down which inherited habits around home still hurt—and design one small ritual that replaces them.',
    ],
    watchouts:
      'Touching old roots feels raw on day one. Keep regular meals, real sleep, and one trusted friend on speed dial while the past exhales.',
    bestFor: ['Peace'],
  },
  'Chiron-ASC': {
    id: 'Chiron-ASC',
    planet: 'Chiron',
    angle: 'ASC',
    title: 'Chiron on the Ascendant',
    theme: 'Dropping the armor disarms the whole street',
    energy:
      'You spend enormous energy trying to look put-together when you feel bruised underneath. Along your rising Chiron horizon, taking off the armor works like medicine—strangers relax around your unguarded presence, empathy runs sharp, and imperfect chapters stop feeling like flaws to hide.',
    opportunities: [
      'Anchor days with somatic rituals—long swims, waterfront walks, slow stretching—that bring you back inside your own skin.',
      'Watch how plain self-acceptance opens warmer rooms than rehearsed confidence ever managed.',
    ],
    watchouts:
      'Treating every season as a wound to analyze steals ordinary joy. Leave plenty of space for laughter, good food, and lightness.',
    bestFor: ['Peace', 'Love'],
  },
  'Chiron-DSC': {
    id: 'Chiron-DSC',
    planet: 'Chiron',
    angle: 'DSC',
    title: 'Chiron on the Descendant',
    theme: 'Candid mirrors that mend old patterns',
    energy:
      'You have repeated the same relational bruise enough times to spot it coming—and still wondered how to break the loop. Where Chiron crosses your western horizon, people arrive who meet your honesty without flinching: mentors, companions, and partners who help rewrite how trust feels.',
    opportunities: [
      'Choose one-on-one friendships where listening outweighs quick advice and nobody performs perfection.',
      'Practice voicing one clear boundary early and notice how the right people lean closer instead of pulling away.',
    ],
    watchouts:
      'Slipping into rescuer mode burns love out fast. Meet people here as full equals, never projects waiting for you to fix.',
    bestFor: ['Love', 'Peace'],
  },

  // === NORTH NODE ===
  'NorthNode-MC': {
    id: 'NorthNode-MC',
    planet: 'NorthNode',
    angle: 'MC',
    title: 'North Node on the Midheaven',
    theme: 'A calling past what you already mastered',
    energy:
      'You are dangerously good at roles you stopped loving two years ago. With the North Node crowning your Midheaven, the future pulls harder than your résumé—unfamiliar rooms, stretch collaborations, and timely public pivots point straight toward who you are becoming, not who you used to be.',
    opportunities: [
      'Say yes to the room or project that feels slightly past your muscle memory—growth accelerates fastest right at that edge.',
      'Track recurring invitations here; patterns appearing twice are signposts for your next five years.',
    ],
    watchouts:
      'Beginner awkwardness tempts you back toward old, applauded habits. Stay clumsy for ninety days rather than retreating to a ceiling you already beat.',
    bestFor: ['Career', 'Wealth'],
  },
  'NorthNode-IC': {
    id: 'NorthNode-IC',
    planet: 'NorthNode',
    angle: 'IC',
    title: 'North Node on the Imum Coeli',
    theme: 'Claiming the home your future needs',
    energy:
      'Running from airport to inbox makes it easy to avoid asking where your actual life lives. With the North Node anchored beneath your lower meridian, trajectory turns inward—pulling you toward chosen community, deeper roots, and a private floor sturdy enough to hold the next decade.',
    opportunities: [
      'Walk neighborhoods asking where you could imagine four seasons—not just a photogenic long weekend.',
      'Pour real time into shared tables, local anchors, and domestic stability that nourishes long-arc work.',
    ],
    watchouts:
      'Addiction to constant public output resists slowing down. Give private life the same fierce commitment you hand your calendar.',
    bestFor: ['Peace', 'Love'],
  },
  'NorthNode-ASC': {
    id: 'NorthNode-ASC',
    planet: 'NorthNode',
    angle: 'ASC',
    title: 'North Node on the Ascendant',
    theme: 'Meeting the next version of yourself',
    energy:
      'Part of you keeps waiting for someone else’s nod before claiming the life sitting right in front of you. Along your rising North Node horizon, borrowed scripts stop working—solo walks feel bracing and sharp, your voice drops an octave into clarity, and self-directed momentum kicks awake.',
    opportunities: [
      'Travel solo, open an independent studio practice, and test daily rhythms chosen purely by your own compass.',
      'Catch every moment polite compromise tries to mute your appetite—and choose cleanly for yourself instead.',
    ],
    watchouts:
      'Fast personal evolution rattles old circles and familiar routines. Move at a humane pace without apologizing for outgrowing yesterday.',
    bestFor: ['Nomad', 'Career'],
  },
  'NorthNode-DSC': {
    id: 'NorthNode-DSC',
    planet: 'NorthNode',
    angle: 'DSC',
    title: 'North Node on the Descendant',
    theme: 'Fateful allies who bend your arc',
    energy:
      'Hyper-independence kept you safe, and now it is quietly capping how far you can go. Where the North Node meets your western horizon, destiny walks in wearing someone else’s shoes—unexpected allies, collaborators, and partners widen your horizon far beyond solo grit.',
    opportunities: [
      'Step into collaborative studios, salon dinners, and joint trips with people from completely unfamiliar worlds.',
      'Let someone else carry half the map—real interdependence unlocks chapters solo effort cannot reach.',
    ],
    watchouts:
      'Defaulting to "I’ll just do it myself" closes the exact doors this latitude opens. Stay receptive while keeping your own compass steady.',
    bestFor: ['Love', 'Nomad'],
  },
};

export function getLineInterpretation(planet: Planet, angle: Angle): LineInterpretation {
  return LINE_INTERPRETATIONS[`${planet}-${angle}`];
}

export function getAllInterpretations(): LineInterpretation[] {
  const out: LineInterpretation[] = [];
  for (const planet of PLANET_ORDER) {
    for (const angle of ANGLE_ORDER) {
      out.push(LINE_INTERPRETATIONS[`${planet}-${angle}`]);
    }
  }
  return out;
}

/**
 * Rich royal mineral ink palette calibrated for crisp legibility (>= 4.5:1 contrast)
 * on warm ivory vellum (#F4ECE0) cartographic parchment themes.
 */
export const PARCHMENT_PLANET_COLORS: Record<Planet, string> = {
  Sun: '#87580C',
  Moon: '#4E5D6C',
  Mercury: '#1F6E75',
  Venus: '#9E3E55',
  Mars: '#9C3526',
  Jupiter: '#1E4D7B',
  Saturn: '#3D434C',
  Uranus: '#1B6B5F',
  Neptune: '#4A3F82',
  Pluto: '#6E2C42',
  Chiron: '#8A4535',
  NorthNode: '#256B62',
};

/**
 * Standard astronomical glyphs for compact canvas labels and chart legends.
 * Pair with accessible text labels in interactive controls.
 */
export const PLANET_GLYPHS: Record<Planet, string> = {
  Sun: '☉',
  Moon: '☽',
  Mercury: '☿',
  Venus: '♀',
  Mars: '♂',
  Jupiter: '♃',
  Saturn: '♄',
  Uranus: '♅',
  Neptune: '♆',
  Pluto: '♇',
  Chiron: '⚷',
  NorthNode: '☊',
};

/**
 * Zodiac symbols pinned to monochrome text presentation (VS15 U+FE0E) so
 * operating systems do not substitute purple emoji squares.
 */
export const ZODIAC_GLYPHS: Record<ZodiacSign, string> = {
  Aries: '♈\uFE0E',
  Taurus: '♉\uFE0E',
  Gemini: '♊\uFE0E',
  Cancer: '♋\uFE0E',
  Leo: '♌\uFE0E',
  Virgo: '♍\uFE0E',
  Libra: '♎\uFE0E',
  Scorpio: '♏\uFE0E',
  Sagittarius: '♐\uFE0E',
  Capricorn: '♑\uFE0E',
  Aquarius: '♒\uFE0E',
  Pisces: '♓\uFE0E',
};

// LIFE_LENS_PRESETS, LifeLensId, and LifeLensPreset are re-exported from './lenses' above.

const PARAN_ANGLE_VERBS: Record<Angle, string> = {
  MC: 'crowning public ambition',
  IC: 'anchored beneath private roots',
  ASC: 'rising through everyday instinct',
  DSC: 'setting across close encounters',
};

const PARAN_PLANET_NOUNS: Record<Planet, string> = {
  Sun: 'vitality and clear spotlight',
  Moon: 'belonging and emotional pulse',
  Mercury: 'sharp voice and live exchange',
  Venus: 'ease and magnetic warmth',
  Mars: 'nerve and unfiltered drive',
  Jupiter: 'breadth and generous tailwind',
  Saturn: 'spine and earned mastery',
  Uranus: 'originality and sudden freedom',
  Neptune: 'imagination and twilight atmosphere',
  Pluto: 'truth and irreversible renewal',
  Chiron: 'honest repair and hard-won wisdom',
  NorthNode: 'future calling and uncharted pull',
};

/**
 * Editorial explanation for a latitude crossing (paran) where two planetary lines intersect.
 */
export function getParanNarrative(
  pA: Planet,
  aA: Angle,
  pB: Planet,
  aB: Angle,
): { headline: string; body: string } {
  const labelA = PLANET_COLORS[pA].label;
  const labelB = PLANET_COLORS[pB].label;
  const headline = `${labelA} ${aA} × ${labelB} ${aB}`;
  if (pA === pB) {
    return {
      headline,
      body: `Across this entire parallel of latitude, ${labelA} echoes twice—linking ${PARAN_ANGLE_VERBS[aA]} directly with ${PARAN_ANGLE_VERBS[aB]}. Themes of ${PARAN_PLANET_NOUNS[pA]} color both your inner posture and the rooms you walk into.`,
    };
  }
  const motifA = PARAN_PLANET_NOUNS[pA];
  const motifB = PARAN_PLANET_NOUNS[pB];
  return {
    headline,
    body: `This latitude crossing braids ${labelA} (${PARAN_ANGLE_VERBS[aA]}) directly into ${labelB} (${PARAN_ANGLE_VERBS[aB]}). Everywhere along this belt of Earth, ${motifA} meets ${motifB}—adding a second harmonic undercurrent beneath your nearby lines.`,
  };
}

const RELOCATED_ASC_NARRATIVES: Record<ZodiacSign, string> = {
  Aries:
    'With Aries rising here, hesitation drops off your shoulders—you move first, speak straight, and break trail instead of waiting for permission.',
  Taurus:
    'With Taurus rising here, your nervous system settles into steady ground—good food, real textures, and solid daily rhythms matter more than speed.',
  Gemini:
    'With Gemini rising here, your mind switches into stereo—bookshops, sharp banter, changing itineraries, and fast exchanges keep the week electric.',
  Cancer:
    'With Cancer rising here, places land straight in memory and feeling—trusted cafés and residential streets become emotional anchors within days.',
  Leo:
    'With Leo rising here, self-editing steps back—your warmth, storytelling, and personal style walk into the room before you say a word.',
  Virgo:
    'With Virgo rising here, attention locks onto precision and order—clean routines, sharp editing, and tangible improvement give every day backbone.',
  Libra:
    'With Libra rising here, grace and proportion lead first impressions—beautiful squares, real dialogue, and magnetic partnerships open doors effortlessly.',
  Scorpio:
    'With Scorpio rising here, small talk loses its grip—your radar for what is unspoken turns razor-sharp, and depth replaces polite performance.',
  Sagittarius:
    'With Sagittarius rising here, walls feel lower and skies wider—big questions, humor, and spontaneous leaps carry you farther than careful plans.',
  Capricorn:
    'With Capricorn rising here, composure and long-arc resolve take the lead—rooms read your authority early, rewarding discipline over flash.',
  Aquarius:
    'With Aquarius rising here, conformity stops sticking—eccentric circles, original ideas, and spacious independence feel completely natural.',
  Pisces:
    'With Pisces rising here, harsh edges dissolve—music, water, twilight light, and vivid empathy guide how you read every street.',
};

const RELOCATED_MC_NARRATIVES: Record<ZodiacSign, string> = {
  Aries:
    'An Aries Midheaven pushes you to lead from the front—pioneering ventures and bold solo decisions carry your name fastest.',
  Taurus:
    'A Taurus Midheaven rewards tangible permanence—design, food, physical value, and steady stewardship outlast noisy hype.',
  Gemini:
    'A Gemini Midheaven puts writing, media, teaching, and agile synthesis at the center of how your voice travels.',
  Cancer:
    'A Cancer Midheaven turns empathy into leadership—hospitality, storytelling, and rooms people genuinely trust carry your signature.',
  Leo:
    'A Leo Midheaven pulls your work straight into daylight—directing, performing, presenting, and heart-led authority refuse to hide.',
  Virgo:
    'A Virgo Midheaven builds reputation through precision—editorial rigor, research, and practical mastery others quietly rely on.',
  Libra:
    'A Libra Midheaven elevates curation, design, diplomacy, and partnerships where aesthetic instinct and fairness steer the room.',
  Scorpio:
    'A Scorpio Midheaven draws public focus toward deep investigation, psychology, and turning tangled chapters into undeniable clarity.',
  Sagittarius:
    'A Sagittarius Midheaven stretches vocation across borders—publishing, teaching, strategy, and expansive vision thrive here.',
  Capricorn:
    'A Capricorn Midheaven builds lasting architecture—institutional authority and patient mastery designed to stand well past a single season.',
  Aquarius:
    'An Aquarius Midheaven points toward inventive systems, collective networks, and original work that rewrites outdated rules.',
  Pisces:
    'A Pisces Midheaven frames public work through cinema, sound, compassion, and poetic resonance that reaches past literal headlines.',
};

export function getRelocatedSignNarrative(sign: ZodiacSign, angle: 'ASC' | 'MC'): string {
  return angle === 'ASC' ? RELOCATED_ASC_NARRATIVES[sign] : RELOCATED_MC_NARRATIVES[sign];
}

// ============================================================================
// V5 Helper 1: Relocated Rising Alter-Ego Shift Narrative (Natal -> Relocated)
// ============================================================================

const NATAL_HABIT_BY_SIGN: Record<
  ZodiacSign,
  { armor: string; atHome: string; homecoming: string }
> = {
  Aries: {
    armor: 'Aries urgency',
    atHome: 'At home, you charge straight at friction before checking whether the fight is even yours.',
    homecoming: 'Your directness and instinct to move first land cleanly on this street without needing translation.',
  },
  Taurus: {
    armor: 'Taurus caution',
    atHome: 'At home, you hold your ground carefully and wait for proof before risking comfort.',
    homecoming: 'Your grounded pace and hunger for tangible beauty sync straight into the rhythm of daily life here.',
  },
  Gemini: {
    armor: 'Gemini mental static',
    atHome: 'At home, your mind runs three conversations ahead of the room.',
    homecoming: 'Your quick wit and appetite for live exchange feel native to the tempo of these streets.',
  },
  Cancer: {
    armor: 'Cancer guard',
    atHome: 'At home, you scan the emotional weather of every room before checking your own pulse.',
    homecoming: 'Your emotional radar and instinct for genuine warmth recognize familiar shelter immediately.',
  },
  Leo: {
    armor: 'Leo performance',
    atHome: 'At home, you feel the unspoken pressure to keep the room bright even when you are tired.',
    homecoming: 'Your natural warmth and unmistakable presence take up their full space without apology.',
  },
  Virgo: {
    armor: 'Virgo self-editing',
    atHome: 'At home, you edit yourself three times before letting an imperfect sentence out.',
    homecoming: 'Your eye for detail and devotion to doing things cleanly feel respected rather than nitpicked.',
  },
  Libra: {
    armor: 'Libra diplomacy',
    atHome: 'At home, you smooth the edges of a room automatically before anyone asks.',
    homecoming: 'Your aesthetic instinct and gift for effortless rapport match the social cadence here.',
  },
  Scorpio: {
    armor: 'Scorpio vigilance',
    atHome: 'At home, you keep your cards close and read every subtext twice.',
    homecoming: 'Your appetite for depth and zero tolerance for fake small talk feel completely at ease.',
  },
  Sagittarius: {
    armor: 'Sagittarius restlessness',
    atHome: 'At home, you already have one eye on the horizon before unpacking.',
    homecoming: 'Your open stride, blunt humor, and hunger for wider skies meet no unnecessary walls.',
  },
  Capricorn: {
    armor: 'Capricorn armor',
    atHome: 'At home, you shoulder the room’s logistics and composure before anyone asks.',
    homecoming: 'Your spine, restraint, and long-arc ambition earn immediate trust on arrival.',
  },
  Aquarius: {
    armor: 'Aquarius detachment',
    atHome: 'At home, you watch the room from a half-step back to protect your independence.',
    homecoming: 'Your originality and allergy to stale rules finally have room to breathe out loud.',
  },
  Pisces: {
    armor: 'Pisces blur',
    atHome: 'At home, you absorb everyone’s mood until your own edges go foggy.',
    homecoming: 'Your imagination and emotional depth land softly in streets that don’t rush them.',
  },
};

const RELOCATED_AWAKENING_BY_SIGN: Record<
  ZodiacSign,
  { wheel: string; shift: string }
> = {
  Aries: {
    wheel: 'Your Aries nerve takes the wheel.',
    shift: 'hesitation evaporates, your stride sharpens, and you act on clean instinct instead of waiting for consensus.',
  },
  Taurus: {
    wheel: 'Your Taurus steadiness takes the wheel.',
    shift: 'the rush drops out of your chest, sensory pleasure slows your week down, and solid ground feels worth savoring.',
  },
  Gemini: {
    wheel: 'Your Gemini wit takes the wheel.',
    shift: 'every walk sparks live banter, fresh ideas arrive mid-sentence, and lightness replaces heavy over-planning.',
  },
  Cancer: {
    wheel: 'Your Cancer heart takes the wheel.',
    shift: 'defenses soften, favorite cafés feel like anchors within days, and belonging matters more than status.',
  },
  Leo: {
    wheel: 'Your Leo warmth walks straight into the light.',
    shift: 'self-editing loosens its grip—rooms respond to your heat, candor, and presence rather than polished perfection.',
  },
  Virgo: {
    wheel: 'Your Virgo clarity takes the wheel.',
    shift: 'static clears out, routines click into crisp focus, and mastering real details feels deeply calming.',
  },
  Libra: {
    wheel: 'Your Libra magnetism takes the wheel.',
    shift: 'rough edges smooth out, aesthetic delight sharpens your eye, and conversation opens doors without force.',
  },
  Scorpio: {
    wheel: 'Your Scorpio instinct takes the wheel.',
    shift: 'small talk loses its pull, your radar for what is unspoken turns razor-sharp, and you feel strangely relieved not to perform.',
  },
  Sagittarius: {
    wheel: 'Your Sagittarius appetite takes the wheel.',
    shift: 'walls feel lower, laughter lands bigger, and taking a bold leap feels lighter than playing it safe.',
  },
  Capricorn: {
    wheel: 'Your Capricorn backbone takes the wheel.',
    shift: 'fluff drops away, rooms read your composure before you speak, and long-term authority feels natural to hold.',
  },
  Aquarius: {
    wheel: 'Your Aquarius freedom takes the wheel.',
    shift: 'borrowed expectations stop sticking, eccentric rooms feel electric, and living off-script feels effortless.',
  },
  Pisces: {
    wheel: 'Your Pisces intuition takes the wheel.',
    shift: 'hard timelines soften at the corners, music and light land straight in your chest until you remember how it feels to be unguarded.',
  },
};

/**
 * Generates an arresting before -> after relocated Rising ("alter-ego") shift narrative
 * comparing the user's natal Ascendant with their relocated Ascendant in `cityName`.
 * Handles both sign shifts and same-sign homecomings cleanly.
 */
export function getRelocatedRisingShiftNarrative(
  natalSign: ZodiacSign,
  relocatedSign: ZodiacSign,
  cityName: string,
): RelocatedShiftNarrative {
  const natal = NATAL_HABIT_BY_SIGN[natalSign];

  if (natalSign === relocatedSign) {
    return {
      headline: `No alter-ego needed—${cityName} meets your ${natalSign} Rising head-on.`,
      body: `Your Ascendant stays anchored in ${natalSign} here, so you don’t have to translate who you are for the street. ${natal.homecoming} What changes in ${cityName} isn’t your outer instinct—it’s the planetary lines and house emphasis turning up the volume on what is already yours.`,
    };
  }

  const relocated = RELOCATED_AWAKENING_BY_SIGN[relocatedSign];
  return {
    headline: `Your ${natal.armor} steps back. ${relocated.wheel}`,
    body: `${natal.atHome} In ${cityName}, your rising horizon shifts from ${natalSign} to ${relocatedSign}: ${relocated.shift}`,
  };
}

// ============================================================================
// V5 Helper 2: Past City Retrospective "Goosebumps Proof" Receipt
// ============================================================================

const PAST_CITY_BY_PLANET: Record<
  Planet,
  {
    toneLabel: string;
    headlines: Record<Angle, (city: string) => string>;
    chapterMeaning: Record<Angle, string>;
    proofCloser: string;
    reflectionPrompt: (city: string) => string;
  }
> = {
  Saturn: {
    toneLabel: 'SATURN CRUCIBLE',
    headlines: {
      MC: (c) => `No wonder ${c} felt like a test you couldn’t fail.`,
      IC: (c) => `No wonder ${c} felt heavier behind closed doors than anyone saw.`,
      ASC: (c) => `No wonder ${c} asked you to grow up twice as fast.`,
      DSC: (c) => `No wonder relationships in ${c} never stayed casual.`,
    },
    chapterMeaning: {
      MC: 'That chapter was never built for easy applause—it was pressure-testing your spine and proving what you can carry when nobody rescues you.',
      IC: 'That chapter stripped away makeshift comfort so you could see what real emotional roots actually require.',
      ASC: 'That chapter cut away small talk and shortcuts until your real discipline and self-respect stepped forward.',
      DSC: 'That chapter stress-tested promises early so you could tell who truly stays when winter hits.',
    },
    proofCloser: 'You didn’t imagine the weight. It was literally on your meridian.',
    reflectionPrompt: (c) =>
      `What part of your backbone did ${c} force you to build—and what weight from that chapter are you finally allowed to put down?`,
  },
  Pluto: {
    toneLabel: 'PLUTO ALCHEMY',
    headlines: {
      MC: (c) => `No wonder ${c} burned away the path you thought you wanted.`,
      IC: (c) => `No wonder ${c} brought buried memories straight to the surface.`,
      ASC: (c) => `No wonder you didn’t leave ${c} as the same person who arrived.`,
      DSC: (c) => `No wonder the people you met in ${c} still echo in your bones.`,
    },
    chapterMeaning: {
      MC: 'That chapter refused cosmetic titles—it tore down an outgrown career script so real leverage could replace it.',
      IC: 'That chapter wasn’t bad luck; it was an excavation clearing out private patterns you had outlived.',
      ASC: 'That chapter shed an old skin completely, turning every room into a mirror for your real voltage.',
      DSC: 'That chapter bypassed polite surfaces completely, using unforgettable mirrors to expose what you actually stand for.',
    },
    proofCloser: 'You didn’t imagine the intensity. You were standing straight inside an alchemy corridor.',
    reflectionPrompt: (c) =>
      `Which old version of yourself ended in ${c}—and what undeniable truth survived the fire?`,
  },
  Mars: {
    toneLabel: 'MARS VOLTAGE',
    headlines: {
      MC: (c) => `No wonder ${c} ran your ambition at a hundred miles an hour.`,
      IC: (c) => `No wonder you could never fully exhale behind closed doors in ${c}.`,
      ASC: (c) => `No wonder ${c} kept your pulse wired from the week you landed.`,
      DSC: (c) => `No wonder sparks and friction shared the exact same wire in ${c}.`,
    },
    chapterMeaning: {
      MC: 'That chapter poured jet fuel on momentum—great for shipping bold moves, unforgiving when you needed real rest.',
      IC: 'That chapter kept your nervous system half-laced in running shoes, pushing you to break out of stagnant walls.',
      ASC: 'That chapter burned off hesitation fast, turning up both your courage and your impatience.',
      DSC: 'That chapter drew unfiltered, high-charge people who woke up your boundaries whether you asked or not.',
    },
    proofCloser: 'You didn’t imagine the urgency. Mars was humming straight through that longitude.',
    reflectionPrompt: (c) =>
      `Where did ${c}’s voltage wake up your nerve—and where did it simply leave your nervous system frayed?`,
  },
  Venus: {
    toneLabel: 'VENUS HARMONY',
    headlines: {
      MC: (c) => `No wonder your taste and work caught light so easily in ${c}.`,
      IC: (c) => `No wonder everyday mornings in ${c} felt too lovely to rush.`,
      ASC: (c) => `No wonder your armor dropped the moment you reached ${c}.`,
      DSC: (c) => `No wonder connection felt effortless in ${c}.`,
    },
    chapterMeaning: {
      MC: 'That chapter showed you what happens when beauty, warmth, and proportion open doors faster than strain.',
      IC: 'That chapter softened chronic hurry and reminded your body how deeply sweetness and sanctuary refuel you.',
      ASC: 'That chapter lowered your guard so charm, ease, and pleasure arrived without you auditioning for them.',
      DSC: 'That chapter let you experience warmth meeting you halfway—instead of carrying 80% of the room alone.',
    },
    proofCloser: 'That ease wasn’t a fluke. Venus was woven straight into your sky there.',
    reflectionPrompt: (c) =>
      `What part of you felt easiest to love in ${c}—and how do you invite that rhythm back into your week now?`,
  },
  Jupiter: {
    toneLabel: 'JUPITER EXPANSION',
    headlines: {
      MC: (c) => `No wonder doors opened bigger in ${c}.`,
      IC: (c) => `No wonder ${c} gave you room to exhale and think larger.`,
      ASC: (c) => `No wonder luck seemed to meet you halfway in ${c}.`,
      DSC: (c) => `No wonder the people you met in ${c} widened your whole map.`,
    },
    chapterMeaning: {
      MC: 'That chapter stretched your sense of scale past local ceilings, matching bold timing with real openings.',
      IC: 'That chapter loosened scarcity in your chest and handed you a wider, luckier floor to stand on.',
      ASC: 'That chapter put a tailwind at your back—strangers, detours, and big leaps landed lighter than usual.',
      DSC: 'That chapter brought generous allies whose perspective doubled what you dared to picture next.',
    },
    proofCloser: 'That momentum wasn’t random—Jupiter was amplifying your horizon right overhead.',
    reflectionPrompt: (c) =>
      `Which bold leap felt obvious in ${c} that still deserves more space in your life today?`,
  },
  Sun: {
    toneLabel: 'SOLAR CLARITY',
    headlines: {
      MC: (c) => `No wonder ${c} pulled you out from behind the curtain.`,
      IC: (c) => `No wonder ${c} lit up your private life from the inside.`,
      ASC: (c) => `No wonder you felt unmistakably awake in ${c}.`,
      DSC: (c) => `No wonder the right people saw you so clearly in ${c}.`,
    },
    chapterMeaning: {
      MC: 'That chapter stopped letting you shrink—your voice, output, and conviction stepped straight into daylight.',
      IC: 'That chapter poured warmth into home life and reminded you how strong you feel when nobody is grading you.',
      ASC: 'That chapter switched on direct vitality, making you quicker to initiate and harder to overlook.',
      DSC: 'That chapter reflected your brightest self back through lively company and mutual respect.',
    },
    proofCloser: 'That clarity wasn’t coincidence. Your natal Sun was literally crossing that sky.',
    reflectionPrompt: (c) =>
      `What felt natural to claim in ${c} that you still shrink back from elsewhere?`,
  },
  Moon: {
    toneLabel: 'LUNAR MIRROR',
    headlines: {
      MC: (c) => `No wonder your mood and work felt inseparable in ${c}.`,
      IC: (c) => `No wonder ${c} felt like memory before you even unpacked.`,
      ASC: (c) => `No wonder every street in ${c} hit you straight in the chest.`,
      DSC: (c) => `No wonder closeness formed so fast in ${c}.`,
    },
    chapterMeaning: {
      MC: 'That chapter wired your emotional radar straight into public life, rewarding work with a human pulse.',
      IC: 'That chapter spoke straight to your nervous system—familiar, nostalgic, and deeply tender.',
      ASC: 'That chapter turned your sensory awareness all the way up so light, weather, and moods landed vividly.',
      DSC: 'That chapter dissolved small talk quickly, drawing intimate conversations and soft hospitality.',
    },
    proofCloser: 'You weren’t being overly sensitive. Your natal Moon was directly touching that horizon.',
    reflectionPrompt: (c) =>
      `What emotional need did ${c} bring to the surface that still asks for a real place in your life?`,
  },
  Mercury: {
    toneLabel: 'MERCURY CURRENT',
    headlines: {
      MC: (c) => `No wonder your ideas raced faster in ${c}.`,
      IC: (c) => `No wonder ${c} turned your private hours into a thinking chamber.`,
      ASC: (c) => `No wonder every walk in ${c} sparked a new plan.`,
      DSC: (c) => `No wonder one conversation in ${c} shifted your whole outlook.`,
    },
    chapterMeaning: {
      MC: 'That chapter sharpened how you wrote, pitched, and connected dots out loud.',
      IC: 'That chapter pulled restless mental tabs inward until notebooks and private inquiry made sense.',
      ASC: 'That chapter turned street motion into mental fuel, keeping your wit sharp and your eyes wide open.',
      DSC: 'That chapter brought nimble minds across your table who challenged stale assumptions mid-sentence.',
    },
    proofCloser: 'That mental hum was mapped right into your coordinates.',
    reflectionPrompt: (c) =>
      `Which idea or conversation from ${c} still refuses to leave you alone?`,
  },
  Uranus: {
    toneLabel: 'URANUS AWAKENING',
    headlines: {
      MC: (c) => `No wonder ${c} broke your original career script overnight.`,
      IC: (c) => `No wonder home felt anything but predictable in ${c}.`,
      ASC: (c) => `No wonder nothing went to plan in ${c}—and freed you anyway.`,
      DSC: (c) => `No wonder the people you met in ${c} flipped your assumptions upside down.`,
    },
    chapterMeaning: {
      MC: 'That chapter shook loose a safe track you had outgrown and pushed you toward an original lane.',
      IC: 'That chapter rewrote what stability meant, trading borrowed templates for genuine air.',
      ASC: 'That chapter wired serendipity into every week until stagnant habits had nowhere to hide.',
      DSC: 'That chapter introduced electric outsiders who broke old agreements wide open.',
    },
    proofCloser: 'That plot twist wasn’t random static—Uranus was live on that horizon.',
    reflectionPrompt: (c) =>
      `What freedom did ${c} jolt awake that you refuse to surrender again?`,
  },
  Neptune: {
    toneLabel: 'NEPTUNE REVERIE',
    headlines: {
      MC: (c) => `No wonder ${c} made ordinary ambition feel half-real.`,
      IC: (c) => `No wonder ${c} felt like stepping inside a twilight dream.`,
      ASC: (c) => `No wonder ${c} felt cinematic—and hard to hold with both hands.`,
      DSC: (c) => `No wonder romance and longing blurred together in ${c}.`,
    },
    chapterMeaning: {
      MC: 'That chapter dissolved rigid plans in favor of art, intuition, and subtle creative drift.',
      IC: 'That chapter wrapped everyday life in sea fog and silence, asking speed to loosen its grip.',
      ASC: 'That chapter thinned the border between you and the street, heightening wonder and porosity alike.',
      DSC: 'That chapter pulled you into poetic, soulful mirrors that asked you to tell devotion apart from projection.',
    },
    proofCloser: 'You didn’t imagine that dreamlike haze—Neptune was resting directly on your angle.',
    reflectionPrompt: (c) =>
      `What part of ${c} was genuine magic—and what part was a mirage you can see clearly now?`,
  },
  Chiron: {
    toneLabel: 'CHIRON REPAIR',
    headlines: {
      MC: (c) => `No wonder ${c} turned your hardest lesson into your real voice.`,
      IC: (c) => `No wonder ${c} touched an old family nerve—and began mending it.`,
      ASC: (c) => `No wonder ${c} made pretending to be bulletproof impossible.`,
      DSC: (c) => `No wonder someone in ${c} mirrored an old bruise straight into daylight.`,
    },
    chapterMeaning: {
      MC: 'That chapter stripped away polished armor until lived honesty became your strongest public gift.',
      IC: 'That chapter surfaced a tender root so you could finally tend it instead of outrunning it.',
      ASC: 'That chapter taught you how disarming plain, unarmored presence really is.',
      DSC: 'That chapter used candid one-on-one mirrors to loosen a relational pattern you carried for years.',
    },
    proofCloser: 'That rawness had a reason—Chiron was passing straight across your sky there.',
    reflectionPrompt: (c) =>
      `What old bruise surfaced in ${c} that has now become wisdom you carry with steadier hands?`,
  },
  NorthNode: {
    toneLabel: 'NODAL CROSSROADS',
    headlines: {
      MC: (c) => `No wonder ${c} pulled you toward a future you hadn’t planned.`,
      IC: (c) => `No wonder ${c} rewrote what home meant for your next decade.`,
      ASC: (c) => `No wonder ${c} felt like a hinge between two versions of you.`,
      DSC: (c) => `No wonder the people you met in ${c} felt strangely fateful.`,
    },
    chapterMeaning: {
      MC: 'That chapter nudged you past safe repetition toward the uncharted work your future required.',
      IC: 'That chapter pulled you away from constant motion toward roots built for who you are becoming.',
      ASC: 'That chapter broke borrowed scripts so your own trajectory could finally take the lead.',
      DSC: 'That chapter brought allies across your path who bent the arc of the years that followed.',
    },
    proofCloser: 'That feeling of strange timing wasn’t accidental—your Lunar North Node runs right through here.',
    reflectionPrompt: (c) =>
      `Looking back, how did ${c} bend your trajectory toward the person you are today?`,
  },
};

const ANGLE_LONG_LABEL: Record<Angle, string> = {
  MC: 'Midheaven',
  IC: 'home meridian',
  ASC: 'rising horizon',
  DSC: 'Descendant',
};

/**
 * Generates an emotionally arresting retrospective "Past City Proof" receipt explaining
 * WHY a city the user already lived in or visited felt the way it did, grounded in
 * exact planetary proximity, relocated rising shift, and paran latitude crossings.
 */
export function getPastCityProofNarrative(
  cityScore: CityScoreResult,
  diff: RelocatedDiffResult | null,
  paransCount: number,
): PastCityProofNarrative {
  const city = cityScore.city.name;
  const primary = cityScore.influences[0] ?? null;

  const risingClause =
    diff && diff.natalChart.ascSign !== diff.relocatedChart.ascSign
      ? ` with your rising sign shifted from ${diff.natalChart.ascSign} to ${diff.relocatedChart.ascSign}`
      : diff
        ? ` with your natal ${diff.relocatedChart.ascSign} Rising holding steady`
        : '';

  const paranClause =
    paransCount > 0
      ? ` and ${paransCount} latitude ${paransCount === 1 ? 'crossing' : 'crossings'} threading that same parallel`
      : '';

  if (primary) {
    const entry = PAST_CITY_BY_PLANET[primary.planet];
    const distKm = Math.round(primary.distanceKm);
    const planetLabel = PLANET_COLORS[primary.planet].label;
    const angleLabel = ANGLE_LONG_LABEL[primary.angle];
    const keyShift = diff?.keyShifts[0];
    const shiftLine = keyShift
      ? ` Even your ${PLANET_COLORS[keyShift.planet].label} relocated into your ${keyShift.relocatedHouse}${keyShift.relocatedHouse === 1 ? 'st' : keyShift.relocatedHouse === 2 ? 'nd' : keyShift.relocatedHouse === 3 ? 'rd' : 'th'} house there.`
      : '';

    return {
      headline: entry.headlines[primary.angle](city),
      verdict: `You were ${distKm} km from your ${planetLabel} ${angleLabel}${risingClause}${paranClause}. ${entry.chapterMeaning[primary.angle]}${shiftLine} ${entry.proofCloser}`,
      reflectionPrompt: entry.reflectionPrompt(city),
      toneLabel: entry.toneLabel,
    };
  }

  const closest = cityScore.closestLine;
  const closestNote = closest
    ? ` Your nearest planetary meridian—${PLANET_COLORS[closest.planet].label} ${closest.angle}—sits ${Math.round(closest.distanceKm)} km away, leaving only a distant whisper.`
    : '';

  if (diff && diff.natalChart.ascSign !== diff.relocatedChart.ascSign) {
    return {
      headline: `${city} didn’t shout—it reshaped your footing through ${diff.relocatedChart.ascSign} Rising.`,
      verdict: `No major planetary line cuts within 350 km of ${city}${paranClause}, which is why life there probably felt breathable or transitional rather than melodramatic.${closestNote} What subtly changed your days was your Ascendant shifting from ${diff.natalChart.ascSign} into ${diff.relocatedChart.ascSign}—rearranging which houses stepped onto center stage.`,
      reflectionPrompt: `When a city lets you breathe without a loud planetary pull, what did you notice yourself building—or avoiding—in ${city}?`,
      toneLabel: paransCount > 0 ? 'LATITUDE PARAN BAND' : 'OPEN HORIZON',
    };
  }

  return {
    headline: `No wonder ${city} felt like an open chapter—the sky stepped back and let you drive.`,
    verdict: `No major planetary line passes within 350 km of ${city}${paranClause}.${closestNote} Unmarked cities act like neutral ground: rather than forcing a crisis or hand-delivering lightning, they mirror back the exact rhythms, habits, and people you chose on your own terms.`,
    reflectionPrompt: `Without a strong celestial push in ${city}, what did that season reveal about what you choose when nobody is steering you?`,
    toneLabel: paransCount > 0 ? 'LATITUDE PARAN BAND' : 'OPEN HORIZON',
  };
}

const TRANSIT_CHAPTER_NOTES: Record<Planet, Record<Angle, string>> = {
  Sun: {
    MC: 'A bright daylight spotlight lands on visible work—step forward and let your name sit cleanly on what you built.',
    IC: 'Warmth turns inward toward home, sunlight, and deep nervous-system recovery.',
    ASC: 'Vitality snaps crisp and immediate; reset your pace and introduce your current chapter without hesitation.',
    DSC: 'Shared enthusiasm and lively company mirror back the momentum ready to grow in you.',
  },
  Moon: {
    MC: 'Your emotional radar and public roles overlap closely—honor shifting energy instead of forcing robotic output.',
    IC: 'A soft exhale pulls you homeward toward simple meals, real sleep, and private roots.',
    ASC: 'Light, street cadence, and ambient moods register twice as vividly—choose calm rooms between busy hours.',
    DSC: 'Warm hospitality and open listening bring fast closeness in one-on-one company.',
  },
  Mercury: {
    MC: 'Words carry extra leverage—pitch, publish, or negotiate while your articulation lands razor-sharp.',
    IC: 'Mental tabs settle indoors; clear records, fill notebooks, and sort domestic plans cleanly.',
    ASC: 'Quick detours and chance conversations spark sudden clarity while you stay in motion.',
    DSC: 'Lively back-and-forth clears stale assumptions and hands you the phrase you were missing.',
  },
  Venus: {
    MC: 'Aesthetic polish, charm, and creative timing open public doors with unusual ease.',
    IC: 'Private rooms beg for beauty, warm lamps, and slow evenings shared with people you adore.',
    ASC: 'Armor drops easily—style, warmth, and small sensory delights arrive without chasing.',
    DSC: 'Affectionate reciprocity turns ordinary meals into magnetic, memorable company.',
  },
  Mars: {
    MC: 'Drive spikes sharply around visible goals—channel that voltage into clear milestones rather than office friction.',
    IC: 'Restless heat stirs indoors; move your body hard and clear cluttered spaces before irritability flares.',
    ASC: 'Courage outruns doubt—take the bold first step while your stride runs fast and candid.',
    DSC: 'Direct, high-spark encounters wake up honest boundaries when both sides stay fair.',
  },
  Jupiter: {
    MC: 'Wider horizons swing open in vocation, publishing, or cross-border reach—say yes to the room one size bigger.',
    IC: 'Generous shelter energy expands home life, hospitality, and inner optimism.',
    ASC: 'A rare tailwind lightens big leaps, long journeys, and welcoming introductions.',
    DSC: 'Generous allies and expansive partnerships double the scale of what you dare picture.',
  },
  Saturn: {
    MC: 'Ambition turns serious—commit to durable mastery that outlives quick applause.',
    IC: 'Foundations ask for honest boundaries, simpler anchors, and stone-solid domestic structure.',
    ASC: 'Distractions fall away so posture, schedule, and real priorities lock into place.',
    DSC: 'Relationships show their true weight—keep promises built for winter, release what wobbles.',
  },
  Uranus: {
    MC: 'A sudden pivot breaks a stale career mold and clears space for original work.',
    IC: 'Home refuses rigid scripts—flexible stays or an abrupt change bring overdue air.',
    ASC: 'Electric serendipity rearranges stale routines and wakes up candid autonomy.',
    DSC: 'Unconventional voices enter sideways and jolt predictable bonds awake.',
  },
  Neptune: {
    MC: 'Imagination outruns spreadsheets—art and intuition lead, so put every practical agreement in writing.',
    IC: 'Twilight, water, and real sleep call louder than errands—let hurry melt off your edges.',
    ASC: 'High-definition sensitivity enriches art and empathy; protect clear boundaries against ambient stress.',
    DSC: 'Poetic longing deepens connection—let ordinary weeks confirm what magical first nights promise.',
  },
  Pluto: {
    MC: 'Cosmetic roles burn off, leaving the one calling and real leverage you can no longer ignore.',
    IC: 'Old private scripts surface to be retired cleanly so a truer home can take root.',
    ASC: 'Concentrated presence slices through surface noise and sheds an outgrown skin.',
    DSC: 'Unfiltered mirrors strip away polite gloss, forging deep trust or clean closure.',
  },
  Chiron: {
    MC: 'Lived honesty ripens into real public authority—your scars become the exact wisdom others trust.',
    IC: 'Old private tender spots loosen without force when met with warmth and steady routines.',
    ASC: 'Dropping rehearsed armor disarms rooms and softens how you carry past chapters.',
    DSC: 'Candid mirrors foster mutual repair when you meet each other as equals, not projects.',
  },
  NorthNode: {
    MC: 'Unfamiliar leadership and stretch rooms pull you past the reputation you already mastered.',
    IC: 'Redefining home and chosen anchors lays the floor for your next decade.',
    ASC: 'Borrowed scripts stop fitting, pulling a braver, self-directed self into the open.',
    DSC: 'Unexpected allies bend your trajectory farther than solo grit ever could.',
  },
};

export function getTransitNarrative(planet: Planet, angle: Angle): string {
  return TRANSIT_CHAPTER_NOTES[planet][angle];
}

const DIM_VIBE_TAGS: Record<Dimension, string> = {
  Career: 'Visible Momentum',
  Love: 'Magnetic Warmth',
  Wealth: 'Open Horizons',
  Peace: 'Deep Exhale',
  Nomad: 'Electric Discovery',
};

const CITY_VERDICT_HOOK: Record<Planet, Record<Angle, string>> = {
  Sun: {
    MC: 'hiding behind modesty stops working—your ambition steps straight into daylight and rooms remember your name.',
    IC: 'warmth switches on behind closed doors—private mornings and sunlit tables refuel you deeper than applause ever could.',
    ASC: 'you walk onto the pavement unmistakably awake—posture sharper, voice clearer, and hesitation gone.',
    DSC: 'the right company brings your brightest self out across the table without you forcing the spark.',
  },
  Moon: {
    MC: 'your emotional radar becomes your public edge—work lands hardest when it carries real human pulse.',
    IC: 'your shoulders drop before you even unpack—dusk streets and familiar stillness pull your nervous system out of overdrive.',
    ASC: 'light, weather, and street cadence land straight in your chest, sharpening intuition from day one.',
    DSC: 'small talk fades early—meals stretch late and closeness forms without the usual wall.',
  },
  Mercury: {
    MC: 'your sharpest ideas finally catch the room—writing, pitching, and live exchange turn directly into momentum.',
    IC: 'racing mental tabs settle into a clear study—scattered notes and private questions finally click into order.',
    ASC: 'your mind wakes up the second your shoes hit the street—every walk sparks a conversation that shifts your plans.',
    DSC: 'quick minds meet yours mid-sentence, turning casual café tables into genuine turning points.',
  },
  Venus: {
    MC: 'taste and proportion open doors faster than strain—rooms soften before you even pitch.',
    IC: 'ordinary mornings feel too lovely to rush—domestic beauty and slow tables remind you what living tastes like.',
    ASC: 'your armor drops without trying—strangers meet you halfway and ease stops feeling like something to earn.',
    DSC: 'you stop auditioning to be liked—warmth arrives unforced, and connection meets you while you are simply living.',
  },
  Mars: {
    MC: 'hesitation burns off on arrival—you can ship a year’s work in a season if you pace the voltage.',
    IC: 'stagnant routines crack open fast—built for a fierce reset, brutal when you only want deep sleep.',
    ASC: 'courage hits before doubt wakes up—your stride speeds up and blunt clarity replaces waiting.',
    DSC: 'chemistry and friction share the exact same wire—bold people wake up your backbone and refuse polite apathy.',
  },
  Jupiter: {
    MC: 'local ceilings stop holding—generous timing, wider stages, and cross-border openings meet your stride.',
    IC: 'scarcity loosens in your chest—spacious rooms, wide skies, and warm hospitality give you room to dream bigger.',
    ASC: 'life feels like walking into a tailwind—humor comes easy and strangers hand you doors you didn’t know were unlocked.',
    DSC: 'generous allies and worldly encounters double the scale of what you dare imagine next.',
  },
  Saturn: {
    MC: 'nobody hands out shortcuts—this longitude tests what you can build when no one is clapping, forging authority that lasts.',
    IC: 'comfort never arrives cheap—solitude clears clutter fast until you build real roots from stone.',
    ASC: 'small talk falls flat and excuses evaporate—humbling early on, formidable for the spine it gives you.',
    DSC: 'casual promises cool fast while commitments get tested early—keep the people who show up in winter.',
  },
  Uranus: {
    MC: 'safe career scripts snap open—sudden pivots and original rooms pull you into work that finally fits your mind.',
    IC: 'home stops following anyone else’s blueprint—flexible stays and sudden turns bring overdue air.',
    ASC: 'routine breaks open overnight—serendipity rewires your week faster than careful itineraries ever could.',
    DSC: 'eccentric allies walk in sideways and wake up conversations that had gone numb.',
  },
  Neptune: {
    MC: 'imagination outruns rigid metrics—film, music, and poetic work thrive, so put practical deals in writing.',
    IC: 'sea fog, lamplight, and silence soften chronic speed until your nervous system remembers stillness.',
    ASC: 'color, sound, and mood land in high definition—magical for art, porous if you skip boundaries.',
    DSC: 'unspoken tenderness melts defenses fast—savor the poetry while letting ordinary Tuesdays confirm what is real.',
  },
  Pluto: {
    MC: 'cosmetic ambition burns off overnight—power dynamics sit near the surface, demanding real substance.',
    IC: 'old ghosts unpack early—an intense, clarifying chapter that retires habits you already outlived.',
    ASC: 'rooms feel your presence before you speak—magnetism runs high and every season sheds an old skin.',
    DSC: 'relationships refuse to stay polite for long—mirrors run deep, unforgiving of half-truths and unforgettable.',
  },
  Chiron: {
    MC: 'hard-won honesty outshines polished perfection—the lessons you paid for become your most trusted voice.',
    IC: 'an old private ache finally finds warm light, turning memory into steadier sanctuary.',
    ASC: 'taking off the armor disarms the whole street—plain self-acceptance opens warmer rooms than rehearsed poise.',
    DSC: 'candid one-on-one mirrors mend relational patterns you carried far too long.',
  },
  NorthNode: {
    MC: 'a calling waits just past the résumé you already mastered—say yes to the room that stretches your edge.',
    IC: 'trajectory turns inward, pulling you toward roots and chosen people built for your next decade.',
    ASC: 'borrowed scripts fall away until you step straight into the version of yourself you’ve been circling.',
    DSC: 'fateful allies cross your path and bend the arc of your next five years past solo grit.',
  },
};

/**
 * 4-Part Goosebumps verdict for any scored destination—anchored directly in the
 * tightest active line and exact kilometer orb, free of Mad-Libs concatenation.
 */
export function getCityAnswerSummary(score: CityScoreResult): {
  verdict: string;
  vibeTag: string;
  watchOut: string;
} {
  const rankedDims = (Object.entries(score.scores) as [Dimension, number][]).sort(
    (a, b) => b[1] - a[1],
  );
  const topDim = rankedDims[0][0];
  const primaryInf = score.influences[0];
  const cityName = score.city.name;
  const vibeTag = score.city.vibe ?? DIM_VIBE_TAGS[topDim];

  if (primaryInf) {
    const interp = getLineInterpretation(primaryInf.planet, primaryInf.angle);
    const planetLabel = PLANET_COLORS[primaryInf.planet].label;
    const angleLabel = ANGLE_LONG_LABEL[primaryInf.angle];
    const distRounded = Math.round(primaryInf.distanceKm);
    const distanceClause =
      distRounded < 80
        ? `With your ${planetLabel} ${angleLabel} crossing ${distRounded} km from ${cityName}`
        : `With your ${planetLabel} ${angleLabel} passing ${distRounded} km from ${cityName}`;
    const mirror = CITY_VERDICT_HOOK[primaryInf.planet][primaryInf.angle];
    return {
      verdict: `${distanceClause}, ${mirror}`,
      vibeTag,
      watchOut: interp.watchouts,
    };
  }

  const closest = score.closestLine;
  if (closest) {
    const interp = getLineInterpretation(closest.planet, closest.angle);
    const planetLabel = PLANET_COLORS[closest.planet].label;
    const distRounded = Math.round(closest.distanceKm);
    return {
      verdict: `${cityName} sits beyond your tight 350 km line orb—the sky steps back so daily life stays breathable and self-authored, with only a distant echo of ${planetLabel} ${closest.angle} (${distRounded} km away).`,
      vibeTag: score.city.vibe ?? 'Open Canvas',
      watchOut: `Unmarked cities let your lived habits, climate fit, and chosen circle steer the chapter. ${interp.watchouts}`,
    };
  }

  return {
    verdict: `${cityName} opens as uncluttered ground in your birth sky—no meridian pushes your tempo, leaving you free to write the chapter at your own cadence.`,
    vibeTag: score.city.vibe ?? 'Open Horizon',
    watchOut:
      'When the sky stays still, notice how your body responds to the light, the streets, and the people you choose first.',
  };
}
