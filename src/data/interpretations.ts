import type {
  Angle,
  CityScoreResult,
  Dimension,
  Planet,
  ZodiacSign,
} from '../engine/types';

export interface LineInterpretation {
  /** Composite key `${planet}-${angle}`, e.g. 'Venus-MC' */
  id: string;
  planet: Planet;
  angle: Angle;
  /** Concise editorial title, e.g. 'Venus on the Midheaven' */
  title: string;
  /** Short evocative theme phrase */
  theme: string;
  /** Two refined, reflective sentences describing the atmosphere of the line */
  energy: string;
  /** Two cultural, experiential, or self-reflective cues */
  opportunities: [string, string];
  /** One calm, grounded balancing note */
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
}

export interface AngleStyleEntry {
  angle: Angle;
  label: string;
  shortLabel: string;
  /** MapLibre line-dasharray pattern (null = solid line) */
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
  },
  Moon: {
    planet: 'Moon',
    color: '#C9CDD4',
    tint: 'rgba(201, 205, 212, 0.14)',
    pigment: 'Pearl Silver',
    glyph: '☽',
    motif: 'Belonging & rhythm',
  },
  Mercury: {
    planet: 'Mercury',
    color: '#7FB2B8',
    tint: 'rgba(127, 178, 184, 0.15)',
    pigment: 'Celadon Slate',
    glyph: '☿',
    motif: 'Dialogue & curiosity',
  },
  Venus: {
    planet: 'Venus',
    color: '#C98A95',
    tint: 'rgba(201, 138, 149, 0.16)',
    pigment: 'Dusty Rose Quartz',
    glyph: '♀',
    motif: 'Beauty & reciprocity',
  },
  Mars: {
    planet: 'Mars',
    color: '#B86A5E',
    tint: 'rgba(184, 106, 94, 0.16)',
    pigment: 'Burnt Terracotta',
    glyph: '♂',
    motif: 'Drive & candor',
  },
  Jupiter: {
    planet: 'Jupiter',
    color: '#6E93B8',
    tint: 'rgba(110, 147, 184, 0.16)',
    pigment: 'Lapis Horizon',
    glyph: '♃',
    motif: 'Breadth & perspective',
  },
  Saturn: {
    planet: 'Saturn',
    color: '#8E939C',
    tint: 'rgba(142, 147, 156, 0.15)',
    pigment: 'Pewter Graphite',
    glyph: '♄',
    motif: 'Craft & endurance',
  },
  Uranus: {
    planet: 'Uranus',
    color: '#6AA89E',
    tint: 'rgba(106, 168, 158, 0.15)',
    pigment: 'Oxidized Verdigris',
    glyph: '♅',
    motif: 'Originality & change',
  },
  Neptune: {
    planet: 'Neptune',
    color: '#8A86B5',
    tint: 'rgba(138, 134, 181, 0.16)',
    pigment: 'Twilight Amethyst',
    glyph: '♆',
    motif: 'Atmosphere & wonder',
  },
  Pluto: {
    planet: 'Pluto',
    color: '#9B6E7B',
    tint: 'rgba(155, 110, 123, 0.16)',
    pigment: 'Aged Garnet',
    glyph: '♇',
    motif: 'Depth & renewal',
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
    arena: 'Public contribution, vocation, and visible direction',
  },
  IC: {
    angle: 'IC',
    label: 'Imum Coeli (IC)',
    shortLabel: 'IC',
    dashArray: [2, 2.5],
    widthScale: 1.0,
    description: 'Lower meridian line directly beneath the earth opposite the Midheaven.',
    arena: 'Home life, memory, privacy, and restoration',
  },
  ASC: {
    angle: 'ASC',
    label: 'Ascendant (ASC)',
    shortLabel: 'ASC',
    dashArray: [6, 3],
    widthScale: 1.05,
    description: 'Eastern horizon curve where the body rises at the moment of birth.',
    arena: 'Presence, first impressions, and personal agency',
  },
  DSC: {
    angle: 'DSC',
    label: 'Descendant (DSC)',
    shortLabel: 'DSC',
    dashArray: [8, 3, 2, 3],
    widthScale: 0.95,
    description: 'Western horizon curve where the body sets opposite the Ascendant.',
    arena: 'Partnership, cultural exchange, and mirror encounters',
  },
};

/**
 * 40 original, restrained editorial interpretations (10 planets × 4 angles).
 * Framed strictly for cultural reflection and exploratory storytelling—never predictive advice.
 */
export const LINE_INTERPRETATIONS: Record<string, LineInterpretation> = {
  // === SUN ===
  'Sun-MC': {
    id: 'Sun-MC',
    planet: 'Sun',
    angle: 'MC',
    title: 'Sun on the Midheaven',
    theme: 'Clear purpose in daylight',
    energy:
      'Along this meridian, personal initiative tends to step naturally into view rather than remaining behind the scenes. Places near the Sun MC often echo with a sense of clarity around what you build, present, or stand behind.',
    opportunities: [
      'Take part in civic gatherings, exhibitions, or speaking venues where sharing your work feels straightforward.',
      'Reflect on projects that express your authentic voice rather than borrowed expectations.',
    ],
    watchouts:
      'Heightened visibility can invite unnecessary comparison; keeping quiet mornings unscheduled helps preserve perspective.',
    bestFor: ['Career', 'Wealth'],
  },
  'Sun-IC': {
    id: 'Sun-IC',
    planet: 'Sun',
    angle: 'IC',
    title: 'Sun on the Imum Coeli',
    theme: 'Warmth anchored at home',
    energy:
      'Here the solar theme turns inward, favoring courtyards, family tables, and unhurried private spaces over public applause. Cities along this line often invite a steadier appreciation for roots, heritage, and domestic craft.',
    opportunities: [
      'Explore neighborhood architecture, local archives, or regional cooking traditions that cultivate a sense of continuity.',
      'Design your living or working quarters around generous natural light and restorative evening rituals.',
    ],
    watchouts:
      'Comfort can occasionally lull curiosity into routine; occasional day trips keep your outlook wide.',
    bestFor: ['Peace'],
  },
  'Sun-ASC': {
    id: 'Sun-ASC',
    planet: 'Sun',
    angle: 'ASC',
    title: 'Sun on the Ascendant',
    theme: 'Unfiltered morning presence',
    energy:
      'At the rising curve, vitality feels immediate and unguarded, as if stepping outside into crisp early sunlight. People often report feeling more decisively themselves, quicker to initiate conversations and set their own pace.',
    opportunities: [
      'Begin a creative journal or solo walking route that notices how the city responds to open, straightforward energy.',
      'Experiment with leading small collaborations or fresh personal habits without over-rehearsing.',
    ],
    watchouts:
      'Strong self-expression works best paired with active listening so you leave room for local nuance.',
    bestFor: ['Career', 'Nomad'],
  },
  'Sun-DSC': {
    id: 'Sun-DSC',
    planet: 'Sun',
    angle: 'DSC',
    title: 'Sun on the Descendant',
    theme: 'Brightness seen through others',
    energy:
      'Where the Sun touches the setting horizon, illumination arrives primarily through dialogue, collaboration, and lively company. Encounters in these cities often feel unusually warm, drawing out shared enthusiasm and mutual respect.',
    opportunities: [
      'Seek co-working salons, duo projects, or dinner conversations that bring contrasting viewpoints together.',
      'Notice the traits you admire most in new acquaintances—they often reflect qualities ready to grow in yourself.',
    ],
    watchouts:
      'Relying too heavily on external affirmation can blur your own compass; retain small rituals solely for yourself.',
    bestFor: ['Love', 'Career'],
  },

  // === MOON ===
  'Moon-MC': {
    id: 'Moon-MC',
    planet: 'Moon',
    angle: 'MC',
    title: 'Moon on the Midheaven',
    theme: 'Empathy in public life',
    energy:
      'This meridian highlights the emotional tone between your inner world and the roles you carry outside. Places beneath it often draw out care-centered, storytelling, or hospitality-oriented pursuits that resonate with community mood.',
    opportunities: [
      'Notice which local institutions, cafés, or neighborhood arts spaces feel genuinely welcoming rather than merely prestigious.',
      'Honor seasonal changes in energy when planning public commitments or long creative sprints.',
    ],
    watchouts:
      'Permeability to public sentiment can feel tiring; brief digital and social pauses restore equilibrium.',
    bestFor: ['Peace', 'Love'],
  },
  'Moon-IC': {
    id: 'Moon-IC',
    planet: 'Moon',
    angle: 'IC',
    title: 'Moon on the Imum Coeli',
    theme: 'Quiet tides of belonging',
    energy:
      'Soft and deeply tactile, the Moon IC line recalls the calm familiarity of evening lamplight and well-loved streets. Travelers often describe an instinctive wish to slow down, cook simply, and linger by water or shaded parks.',
    opportunities: [
      'Spend time in residential markets, libraries, and seaside or riverside promenades at dusk.',
      'Use stays along this corridor for reflection, family storytelling, or resetting everyday sleep and rest habits.',
    ],
    watchouts:
      'Strong nostalgia can make departures feel heavy; treat tenderness as a gentle anchor rather than reluctance to move forward.',
    bestFor: ['Peace', 'Love'],
  },
  'Moon-ASC': {
    id: 'Moon-ASC',
    planet: 'Moon',
    angle: 'ASC',
    title: 'Moon on the Ascendant',
    theme: 'Openhearted sensitivity',
    energy:
      'Along the rising Moon curve, impressions land vividly—light, weather, tone of voice, and street cadence register straight away. This heightens intuition and approachability, making it easier to sense the unspoken rhythm of a city.',
    opportunities: [
      'Follow curiosity through photography, food writing, or sensory walks attuned to sound and atmosphere.',
      'Choose calm, uncluttered neighborhoods that let you recharge easily between busy afternoons.',
    ],
    watchouts:
      'Absorbing every ambient mood can drain focus; clear daily boundaries keep sensitivity generative rather than overwhelming.',
    bestFor: ['Peace', 'Love'],
  },
  'Moon-DSC': {
    id: 'Moon-DSC',
    planet: 'Moon',
    angle: 'DSC',
    title: 'Moon on the Descendant',
    theme: 'Tenderness in companionship',
    energy:
      'Here emotional closeness becomes a natural lens for experiencing place, favoring warm hospitality and familiar rapport. Conversations often shift quickly past small talk toward memory, family, and what feels quietly supportive.',
    opportunities: [
      'Prioritize intimate gatherings, shared meals, or visiting old friends where reciprocity flows effortlessly.',
      'Pay attention to places that teach you healthier ways of both offering and accepting care.',
    ],
    watchouts:
      'Sympathy can sometimes blur personal preferences; speak simply about your own needs to keep balance intact.',
    bestFor: ['Love', 'Peace'],
  },

  // === MERCURY ===
  'Mercury-MC': {
    id: 'Mercury-MC',
    planet: 'Mercury',
    angle: 'MC',
    title: 'Mercury on the Midheaven',
    theme: 'Agile voice and craft',
    energy:
      'A crisp intellectual current runs along the Mercury MC meridian, spotlighting writing, teaching, research, and exchange of ideas. Cities here often reward clear articulation, curious questioning, and nimble problem-solving.',
    opportunities: [
      'Explore bookshops, university lectures, media districts, or workshops that sharpen how you communicate.',
      'Draft essays, talks, or documentation while your mind feels tuned to crisp editing and synthesis.',
    ],
    watchouts:
      'Over-scheduling meetings and constant reading can scatter depth; protect uninterrupted blocks for single-threaded thought.',
    bestFor: ['Career', 'Nomad'],
  },
  'Mercury-IC': {
    id: 'Mercury-IC',
    planet: 'Mercury',
    angle: 'IC',
    title: 'Mercury on the Imum Coeli',
    theme: 'A contemplative study room',
    energy:
      'This lower meridian turns curiosity toward archives, journals, correspondence, and quiet self-inquiry. It suits slow afternoons reading by a window, tracing family letters, or turning scattered notes into coherent reflection.',
    opportunities: [
      'Visit historic libraries, independent bookstores, or calm tea rooms ideal for uninterrupted writing.',
      'Revisit past notebooks to spot recurring questions that still shape your creative path.',
    ],
    watchouts:
      'A busy mind inside a quiet room can drift into rumination; gentle movement outdoors helps complete the thought cycle.',
    bestFor: ['Peace', 'Nomad'],
  },
  'Mercury-ASC': {
    id: 'Mercury-ASC',
    planet: 'Mercury',
    angle: 'ASC',
    title: 'Mercury on the Ascendant',
    theme: 'Quick-witted street curiosity',
    energy:
      'On the eastern horizon, Mercury encourages nimble observation, playful dialogue, and an appetite for learning local idioms. Even brief strolls can spark surprising connections across neighborhoods, transit lines, and chance cafés.',
    opportunities: [
      'Learn basic phrases of the local language and browse transit maps, plaques, and neighborhood zines.',
      'Take sketching walks or short urban explorations that turn everyday details into fresh observations.',
    ],
    watchouts:
      'Restless momentum may skim past quieter wonders; occasionally pause on a single bench and let the scene settle.',
    bestFor: ['Nomad', 'Career'],
  },
  'Mercury-DSC': {
    id: 'Mercury-DSC',
    planet: 'Mercury',
    angle: 'DSC',
    title: 'Mercury on the Descendant',
    theme: 'Lively exchange of perspectives',
    energy:
      'Where Mercury sets, curiosity arrives wearing someone else’s voice—through clever debate, bilingual cafés, and unexpected banter. Places near this curve invite nimble collaboration with people who think quite differently than you do.',
    opportunities: [
      'Join reading clubs, language exchanges, or design critiques centered on thoughtful back-and-forth.',
      'Keep notes on phrases or metaphors picked up in conversation; they often illuminate blind spots.',
    ],
    watchouts:
      'Endless analysis can crowd out quiet feeling; allow some meaningful moments to breathe without commentary.',
    bestFor: ['Nomad', 'Love'],
  },

  // === VENUS ===
  'Venus-MC': {
    id: 'Venus-MC',
    planet: 'Venus',
    angle: 'MC',
    title: 'Venus on the Midheaven',
    theme: 'Grace and aesthetic resonance',
    energy:
      'Venus overhead casts a refined sheen over creative output, hospitality, and public rapport. Cities along this meridian often feel visually engaging, inviting work shaped by proportion, tactile beauty, and thoughtful collaboration.',
    opportunities: [
      'Study local craft traditions, architectural palettes, and exhibition design that refine your own eye.',
      'Share polished creative portfolios or host gatherings where warmth and taste carry equal weight.',
    ],
    watchouts:
      'Favoring surface harmony can soften necessary candor; direct feedback remains an essential ally to lasting craft.',
    bestFor: ['Career', 'Love', 'Wealth'],
  },
  'Venus-IC': {
    id: 'Venus-IC',
    planet: 'Venus',
    angle: 'IC',
    title: 'Venus on the Imum Coeli',
    theme: 'Unhurried domestic beauty',
    energy:
      'Here aesthetic ease settles into private gardens, sunlit kitchens, and welcoming interiors. Destinations near this line often awaken a desire to linger gently, savor regional textures, and cultivate simple everyday elegance.',
    opportunities: [
      'Explore ceramic studios, botanical gardens, or slow weekend markets for small objects that brighten home life.',
      'Host quiet meals with thoughtful lighting and unhurried conversation rather than crowded itineraries.',
    ],
    watchouts:
      'Pleasure in comfort can turn into lingering inertia; balance indulgent afternoons with brisk walks and clear plans.',
    bestFor: ['Peace', 'Love'],
  },
  'Venus-ASC': {
    id: 'Venus-ASC',
    planet: 'Venus',
    angle: 'ASC',
    title: 'Venus on the Ascendant',
    theme: 'Ease, charm, and sensory poise',
    energy:
      'Along the rising Venus curve, daily movement softens into something unforced and welcoming. Light, textiles, music, and neighborhood hospitality often feel easier to appreciate, encouraging graceful encounters and gentle self-expression.',
    opportunities: [
      'Experiment with personal style, photography, or floral and courtyard walks that heighten sensory presence.',
      'Say yes to cultural openings, concerts, and slow café afternoons where natural warmth sets the tone.',
    ],
    watchouts:
      'Smoothing over friction to preserve pleasantness can delay honest choices; kindness includes clarity.',
    bestFor: ['Love', 'Peace'],
  },
  'Venus-DSC': {
    id: 'Venus-DSC',
    planet: 'Venus',
    angle: 'DSC',
    title: 'Venus on the Descendant',
    theme: 'Harmony in shared company',
    energy:
      'Classically treasured as a line of reciprocity, Venus setting highlights artful conversation, partnership, and mutual appreciation. Regions beneath this curve often bring inviting social rhythms and memorable one-on-one encounters.',
    opportunities: [
      'Cultivate unhurried shared travel, museum visits, or collaborative projects rooted in mutual curiosity.',
      'Notice cultural traditions around hospitality, etiquette, and everyday grace that enrich your relationships.',
    ],
    watchouts:
      'Idealizing new places or companions fades with familiarity; grounded pacing lets genuine warmth endure.',
    bestFor: ['Love', 'Peace'],
  },

  // === MARS ===
  'Mars-MC': {
    id: 'Mars-MC',
    planet: 'Mars',
    angle: 'MC',
    title: 'Mars on the Midheaven',
    theme: 'Decisive momentum and rigor',
    energy:
      'An unmistakable pulse of initiative marks the Mars MC meridian, sharpening ambition and preference for tangible results. Places near this line often reward crisp priorities, physical stamina, and willingness to take direct action.',
    opportunities: [
      'Channel energy into demanding creative builds, athletic milestones, or projects with clear finish lines.',
      'Observe how local makers and entrepreneurs handle tight deadlines without losing craftsmanship.',
    ],
    watchouts:
      'Heightened urgency can fray patience in collaboration; deliberate pauses and cool tones keep progress sustainable.',
    bestFor: ['Career'],
  },
  'Mars-IC': {
    id: 'Mars-IC',
    planet: 'Mars',
    angle: 'IC',
    title: 'Mars on the Imum Coeli',
    theme: 'Restless roots and renewal',
    energy:
      'Beneath the surface, Mars stirs energy around personal space, autonomy, and remodeling old patterns. Rather than quiet stillness, these locations can prompt brisk renovation—moving furniture, hiking nearby hills, or clearing emotional clutter.',
    opportunities: [
      'Pair time indoors with outdoor physical outlets such as coastal runs, cycling, or steep neighborhood walks.',
      'Use honest reflection to identify where old habits around home or family feel overly cramped.',
    ],
    watchouts:
      'Small domestic irritations can flare louder here; direct, respectful communication prevents lingering tension.',
    bestFor: ['Nomad'],
  },
  'Mars-ASC': {
    id: 'Mars-ASC',
    planet: 'Mars',
    angle: 'ASC',
    title: 'Mars on the Ascendant',
    theme: 'Brisk step and candid vigor',
    energy:
      'Rising Mars invigorates posture, voice, and readiness to meet unfamiliar terrain head-on. Cities along this curve often feel lively and forthright, encouraging decisive exploration and bold athletic or creative experiments.',
    opportunities: [
      'Tackle active itineraries—ridge trails, morning swims, martial or movement classes—that turn adrenaline into clarity.',
      'Practice speaking plainly and courageously in moments where hesitation usually slows you down.',
    ],
    watchouts:
      'Fast impulses can overlook local pacing or subtle cues; tempering zeal with courtesy keeps doors open.',
    bestFor: ['Career', 'Nomad'],
  },
  'Mars-DSC': {
    id: 'Mars-DSC',
    planet: 'Mars',
    angle: 'DSC',
    title: 'Mars on the Descendant',
    theme: 'Spark through spirited contrast',
    energy:
      'Where Mars crosses the western horizon, encounters carry unmistakable candor and lively friction. Dialogue here rarely drifts into polite blandness; instead, contrasting viewpoints often sharpen clarity and mutual vigor.',
    opportunities: [
      'Engage in collaborative sports, constructive debates, or projects with partners who challenge complacency.',
      'Observe your own response to assertive voices—it often illuminates how cleanly you hold personal boundaries.',
    ],
    watchouts:
      'Defensiveness escalates quickly when both sides push; humor and a slow breath diffuse needless sparring.',
    bestFor: ['Love', 'Career'],
  },

  // === JUPITER ===
  'Jupiter-MC': {
    id: 'Jupiter-MC',
    planet: 'Jupiter',
    angle: 'MC',
    title: 'Jupiter on the Midheaven',
    theme: 'Wide horizons in vocation',
    energy:
      'Expansive and buoyant, Jupiter overhead encourages big-picture thinking, cross-cultural teaching, and generous ambition. Places along this meridian often feel hospitable to broadening your audience, curriculum, or creative scope.',
    opportunities: [
      'Attend international conferences, cultural festivals, or mentor-style exchanges that stretch your worldview.',
      'Step back from minor perfectionism to sketch longer-horizon goals with optimism and structure.',
    ],
    watchouts:
      'Enthusiasm can overextend schedules and budgets alike; pair expansive vision with realistic time margins.',
    bestFor: ['Career', 'Wealth', 'Nomad'],
  },
  'Jupiter-IC': {
    id: 'Jupiter-IC',
    planet: 'Jupiter',
    angle: 'IC',
    title: 'Jupiter on the Imum Coeli',
    theme: 'Generous shelter and perspective',
    energy:
      'Here Jupiter widens the feeling of sanctuary, recalling open verandas, tall ceilings, and welcoming guest tables. Travelers often sense room to breathe deeply, study philosophy, or reconnect with optimistic traditions of hospitality.',
    opportunities: [
      'Seek airy neighborhoods, green parks, or historic residences that echo spaciousness and light.',
      'Share stories across generations or cultures to widen your understanding of what home can mean.',
    ],
    watchouts:
      'Assuming comfort will remain effortless can neglect small upkeep; quiet stewardship sustains abundance.',
    bestFor: ['Peace', 'Wealth'],
  },
  'Jupiter-ASC': {
    id: 'Jupiter-ASC',
    planet: 'Jupiter',
    angle: 'ASC',
    title: 'Jupiter on the Ascendant',
    theme: 'Open stride and good humor',
    energy:
      'Along the rising Jupiter curve, life feels slightly taller—curiosity widens, humor softens friction, and horizons invite longer journeys. It is a classic atmosphere for stepping beyond familiar assumptions with relaxed confidence.',
    opportunities: [
      'Follow spontaneous cultural invitations, regional rail journeys, or unfamiliar cuisines that reward openness.',
      'Document broad reflections on ethics, philosophy, or craft while perspective feels uncommonly spacious.',
    ],
    watchouts:
      'Too much confidence can gloss over practical fine print; double-check logistics while keeping your spirit light.',
    bestFor: ['Nomad', 'Wealth', 'Career'],
  },
  'Jupiter-DSC': {
    id: 'Jupiter-DSC',
    planet: 'Jupiter',
    angle: 'DSC',
    title: 'Jupiter on the Descendant',
    theme: 'Abundance found in exchange',
    energy:
      'Setting Jupiter spotlights expansive partnerships, spirited teachers, and welcoming cultural bridges. Cities near this line often introduce people whose generosity, humor, or global outlook noticeably widen your own map.',
    opportunities: [
      'Collaborate with international peers, hosts, or storytellers who open fresh cultural contexts.',
      'Celebrate shared learning through long meals, book swaps, and mutual travel planning.',
    ],
    watchouts:
      'Over-promising out of goodwill creates avoidable strain; thoughtful pacing honors both enthusiasm and reliability.',
    bestFor: ['Love', 'Wealth', 'Nomad'],
  },

  // === SATURN ===
  'Saturn-MC': {
    id: 'Saturn-MC',
    planet: 'Saturn',
    angle: 'MC',
    title: 'Saturn on the Midheaven',
    theme: 'Patient mastery and structure',
    energy:
      'Sober and architectural, the Saturn MC meridian favors deliberate craft, lasting foundations, and earned respect over quick applause. Environments here often ask for composure and reward work built to endure.',
    opportunities: [
      'Focus on long-term skill building, research, or structured projects that benefit from steady editing and discipline.',
      'Admire enduring local architecture and civic craft as reminders of what patience achieves over decades.',
    ],
    watchouts:
      'Heavy standards can slip into undue self-critique; schedule restorative leisure alongside serious commitments.',
    bestFor: ['Career'],
  },
  'Saturn-IC': {
    id: 'Saturn-IC',
    planet: 'Saturn',
    angle: 'IC',
    title: 'Saturn on the Imum Coeli',
    theme: 'Solitude and firm foundations',
    energy:
      'This meridian carries a quiet winter clarity, inviting distillation, simplicity, and honest reckoning with personal foundations. It suits minimalist living, archival research, or periods devoted to steady inner architecture.',
    opportunities: [
      'Declutter possessions and routines until daily life centers strictly on what feels solid and genuinely useful.',
      'Walk historic stone districts or mountain foothills where quiet resilience shapes the landscape.',
    ],
    watchouts:
      'Extended solitude can harden into isolation; deliberate weekly warmth with trusted friends keeps perspective soft.',
    bestFor: ['Peace'],
  },
  'Saturn-ASC': {
    id: 'Saturn-ASC',
    planet: 'Saturn',
    angle: 'ASC',
    title: 'Saturn on the Ascendant',
    theme: 'Measured poise and focus',
    energy:
      'Rising Saturn tempers impulse with calm restraint, emphasizing posture, reliability, and economy of words. Places beneath this curve often clarify priorities swiftly, stripping away decorative distractions.',
    opportunities: [
      'Adopt simple, repeatable daily routines—early walks, focused desk hours, early rest—that steady your stamina.',
      'Notice the subtle freedom that comes from choosing fewer commitments and executing them cleanly.',
    ],
    watchouts:
      'Guarding against mistakes too tightly can dim playfulness; leave space for small experiments with no high stakes.',
    bestFor: ['Career'],
  },
  'Saturn-DSC': {
    id: 'Saturn-DSC',
    planet: 'Saturn',
    angle: 'DSC',
    title: 'Saturn on the Descendant',
    theme: 'Candor, commitment, and respect',
    energy:
      'Where Saturn touches the western horizon, relationships favor clarity, longevity, and mutual accountability over fleeting sparkle. Conversations here often test promises gently, rewarding reliability and mature boundaries.',
    opportunities: [
      'Invest time in longstanding friendships, mentorships, or steady collaborations rooted in honest agreements.',
      'Observe local social norms around punctuality, etiquette, and unspoken trust.',
    ],
    watchouts:
      'Reserve can occasionally read as distance; voicing small appreciations openly keeps serious bonds warm.',
    bestFor: ['Love', 'Career'],
  },

  // === URANUS ===
  'Uranus-MC': {
    id: 'Uranus-MC',
    planet: 'Uranus',
    angle: 'MC',
    title: 'Uranus on the Midheaven',
    theme: 'Unconventional creative direction',
    energy:
      'Electric and crisp, Uranus overhead resists rigid molds, lighting up experimental methods, independent research, and inventive paths. Cities near this meridian often spark sudden pivots toward fresher ways of contributing.',
    opportunities: [
      'Explore design labs, indie publishing, civic-tech gatherings, or avant-garde galleries that question stale habits.',
      'Allow unfinished, original ideas to breathe before trimming them to fit conventional expectations.',
    ],
    watchouts:
      'Constant reinvention can scatter momentum; anchor experimental streaks with one stable weekly habit.',
    bestFor: ['Nomad', 'Career'],
  },
  'Uranus-IC': {
    id: 'Uranus-IC',
    planet: 'Uranus',
    angle: 'IC',
    title: 'Uranus on the Imum Coeli',
    theme: 'A shifting definition of home',
    energy:
      'Here the sense of belonging loosens from traditional templates, welcoming flexible living, unexpected roommates, or periodic relocation. These locations often liberate you from outgrown habits around comfort and routine.',
    opportunities: [
      'Experiment with shorter stays, modular workspaces, or nontraditional urban layouts that foster agility.',
      'Reflect on which inherited traditions still nourish you—and which are ready to evolve.',
    ],
    watchouts:
      'Perpetual uprooting can fatigue the nervous system; deliberate rest markers give independence a calm floor.',
    bestFor: ['Nomad'],
  },
  'Uranus-ASC': {
    id: 'Uranus-ASC',
    planet: 'Uranus',
    angle: 'ASC',
    title: 'Uranus on the Ascendant',
    theme: 'Awake to surprise and originality',
    energy:
      'Along the rising Uranus curve, days carry a brisk breeze of unpredictability and quickened insight. Stepping into these cities often loosens habitual postures, welcoming serendipity, inventive style, and candid autonomy.',
    opportunities: [
      'Leave unscripted gaps in your itinerary for unexpected exhibitions, back-alley studios, or chance detours.',
      'Try an unfamiliar creative medium purely for the pleasure of beginner’s curiosity.',
    ],
    watchouts:
      'Restless pacing thrives when paired with steady sleep, unhurried meals, and grounded friends.',
    bestFor: ['Nomad'],
  },
  'Uranus-DSC': {
    id: 'Uranus-DSC',
    planet: 'Uranus',
    angle: 'DSC',
    title: 'Uranus on the Descendant',
    theme: 'Catalytic, unconventional encounters',
    energy:
      'Setting Uranus draws lively, eccentric voices across your path—thinkers, travelers, and makers who rarely follow standard scripts. Conversations here tend to rearrange assumptions swiftly and refresh stale agreements.',
    opportunities: [
      'Seek cross-disciplinary salons, hackathons, or arts collectives uniting sharply different backgrounds.',
      'Enjoy companionship that respects generous breathing room alongside authentic curiosity.',
    ],
    watchouts:
      'Novelty fades into irritation when commitments remain vague; articulate flexible expectations clearly from the start.',
    bestFor: ['Nomad', 'Love'],
  },

  // === NEPTUNE ===
  'Neptune-MC': {
    id: 'Neptune-MC',
    planet: 'Neptune',
    angle: 'MC',
    title: 'Neptune on the Midheaven',
    theme: 'Poetic vision above the horizon',
    energy:
      'Misty and evocative, Neptune overhead blurs rigid boundaries between vocation, imagination, and compassion. Cities along this meridian often resonate with cinema, music, visual poetry, and restorative creative spaces.',
    opportunities: [
      'Immerse yourself in film archives, chamber music, photography, or contemplative design that speaks without slogans.',
      'Give loose creative hunches room to coalesce gradually rather than demanding immediate commercial metrics.',
    ],
    watchouts:
      'Ambiguity around practical terms invites confusion; write down concrete details for agreements and travel plans.',
    bestFor: ['Peace'],
  },
  'Neptune-IC': {
    id: 'Neptune-IC',
    planet: 'Neptune',
    angle: 'IC',
    title: 'Neptune on the Imum Coeli',
    theme: 'Dreamy sanctuary and quiet water',
    energy:
      'This lower meridian feels soft around the edges, recalling sea fog, candlelit rooms, and unhurried reverie. It favors restorative retreats, ambient music, and environments where silence itself carries texture.',
    opportunities: [
      'Seek waterfront walks, botanical conservatories, or quiet cafés ideal for dreaming and loose journaling.',
      'Use brief stays to soften chronic hurry and notice subtler rhythms of sleep, light, and intuition.',
    ],
    watchouts:
      'Soft focus can drift into escapism; grounding chores and clear daytime schedules keep serenity lucid.',
    bestFor: ['Peace'],
  },
  'Neptune-ASC': {
    id: 'Neptune-ASC',
    planet: 'Neptune',
    angle: 'ASC',
    title: 'Neptune on the Ascendant',
    theme: 'Luminous, permeable atmosphere',
    energy:
      'Along the rising Neptune curve, sensory impressions arrive tinted with twilight nuance—color, shadow, and melody linger longer than usual. This supports deep empathy and artistic absorption alongside a softer outer edge.',
    opportunities: [
      'Explore watercolor sketching, field recording, or dawn walks when streets feel hushed and cinematic.',
      'Honor quieter energy reserves by mixing lively cultural hours with serene solo recovery.',
    ],
    watchouts:
      'Porous boundaries absorb ambient stress effortlessly; pause to ask what truly belongs to you versus the room.',
    bestFor: ['Peace'],
  },
  'Neptune-DSC': {
    id: 'Neptune-DSC',
    planet: 'Neptune',
    angle: 'DSC',
    title: 'Neptune on the Descendant',
    theme: 'Gentle resonance in shared imagination',
    energy:
      'Where Neptune sets, connection feels poetic, forgiving, and subtly unspoken—often blooming over shared art, music, or coastal silence. These settings invite compassion while reminding you to distinguish wonder from projection.',
    opportunities: [
      'Share concerts, cinema evenings, or contemplative walks with companions who appreciate unhurried quiet.',
      'Notice how stories and ideals shape the way you interpret unfamiliar cultures and new friendships.',
    ],
    watchouts:
      'Romanticizing first impressions can obscure simple realities; let trust mature steadily across ordinary days.',
    bestFor: ['Love', 'Peace'],
  },

  // === PLUTO ===
  'Pluto-MC': {
    id: 'Pluto-MC',
    planet: 'Pluto',
    angle: 'MC',
    title: 'Pluto on the Midheaven',
    theme: 'Focused depth and transformation',
    energy:
      'Concentrated and uncompromising, Pluto overhead strips away superficial roles in favor of deeper inquiry and enduring substance. Places along this meridian often feel intense yet clarifying, spotlighting what genuinely matters to leave behind.',
    opportunities: [
      'Devote attention to investigative writing, archival history, psychology, or deep structural redesign.',
      'Notice how historic cities here bear visible marks of reinvention and long-arc resilience.',
    ],
    watchouts:
      'All-or-nothing intensity can turn ordinary hurdles into battles; light perspective and humor lighten the load.',
    bestFor: ['Career'],
  },
  'Pluto-IC': {
    id: 'Pluto-IC',
    planet: 'Pluto',
    angle: 'IC',
    title: 'Pluto on the Imum Coeli',
    theme: 'Quiet excavation and renewal',
    energy:
      'Beneath the horizon, Pluto invites unhurried introspection, ancestral awareness, and honest release of outgrown habits. Settings along this line tend to feel memorable and weighty, suited to deep personal chapters rather than breezy escapes.',
    opportunities: [
      'Explore archaeological sites, layered historic quarters, or long-form reading that honors time and memory.',
      'Keep reflective notes on private patterns ready to retire so space opens for steadier vitality.',
    ],
    watchouts:
      'Lingering on heavy thoughts narrows daylight; pair deep reflection with fresh air, movement, and warm company.',
    bestFor: ['Peace'],
  },
  'Pluto-ASC': {
    id: 'Pluto-ASC',
    planet: 'Pluto',
    angle: 'ASC',
    title: 'Pluto on the Ascendant',
    theme: 'Quiet gravity and reinvention',
    energy:
      'Rising Pluto sharpens perception beneath polite surfaces, favoring authenticity, resilience, and unhurried presence. You may notice less appetite for trivial chatter and a clearer instinct for substantive conversations and craft.',
    opportunities: [
      'Approach unfamiliar places as a careful observer, noticing history beneath modern facades.',
      'Channel strong focus into meaningful personal resets—reading projects, physical endurance, or disciplined editing.',
    ],
    watchouts:
      'Guarded watchfulness can come across as aloof; gentle openness softens first impressions without sacrificing depth.',
    bestFor: ['Nomad'],
  },
  'Pluto-DSC': {
    id: 'Pluto-DSC',
    planet: 'Pluto',
    angle: 'DSC',
    title: 'Pluto on the Descendant',
    theme: 'Candid depth in close mirrors',
    energy:
      'Setting Pluto emphasizes honest, catalytic encounters that bypass polite gloss in favor of candor and emotional depth. Relationships formed or revisited along this curve often catalyze lasting mutual understanding and growth.',
    opportunities: [
      'Favor unhurried, substantive conversations over sprawling networking events.',
      'Observe how intense reflections from others clarify your own unspoken convictions and values.',
    ],
    watchouts:
      'Power struggles drain mutual warmth; steadying curiosity and letting small differences pass preserves trust.',
    bestFor: ['Love'],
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

export type LifeLensId = 'highlights' | 'love' | 'career' | 'luck' | 'peace' | 'all';

export interface LifeLensPreset {
  id: LifeLensId;
  label: string;
  subtitle: string;
  planets: Planet[];
  angles: Angle[];
}

/**
 * Curated viewing lenses that declutter the map into intentional stories.
 * Default "highlights" surfaces the core bright meridians and horizon curves.
 */
export const LIFE_LENS_PRESETS: readonly LifeLensPreset[] = [
  {
    id: 'highlights',
    label: 'Signature Story',
    subtitle: 'Sun, Moon, Venus & Jupiter across MC and complete horizon curves',
    planets: ['Sun', 'Moon', 'Venus', 'Jupiter'],
    angles: ['MC', 'ASC', 'DSC'],
  },
  {
    id: 'love',
    label: 'Love & Connection',
    subtitle: 'Venus, Moon & Sun along complete relationship horizons',
    planets: ['Venus', 'Moon', 'Sun', 'Jupiter'],
    angles: ['DSC', 'ASC', 'IC'],
  },
  {
    id: 'career',
    label: 'Career & Calling',
    subtitle: 'Sun, Jupiter, Saturn & Mars along public meridians and horizons',
    planets: ['Sun', 'Jupiter', 'Saturn', 'Mars', 'Mercury'],
    angles: ['MC', 'ASC', 'DSC'],
  },
  {
    id: 'luck',
    label: 'Growth & Opportunity',
    subtitle: 'Jupiter, Sun & Venus for expansive horizons',
    planets: ['Jupiter', 'Sun', 'Venus', 'Uranus'],
    angles: ['MC', 'ASC', 'DSC', 'IC'],
  },
  {
    id: 'peace',
    label: 'Calm & Sanctuary',
    subtitle: 'Moon, Venus, Neptune & Jupiter on home roots and horizons',
    planets: ['Moon', 'Venus', 'Neptune', 'Jupiter'],
    angles: ['IC', 'ASC', 'DSC'],
  },
  {
    id: 'all',
    label: 'Full Atlas',
    subtitle: 'All 10 planetary bodies across all 4 angles',
    planets: [...PLANET_ORDER],
    angles: [...ANGLE_ORDER],
  },
] as const;

const PARAN_ANGLE_VERBS: Record<Angle, string> = {
  MC: 'overhead in public life',
  IC: 'anchored beneath your private roots',
  ASC: 'rising through everyday presence',
  DSC: 'setting across shared encounters',
};

const PARAN_PLANET_NOUNS: Record<Planet, string> = {
  Sun: 'vitality and clarity',
  Moon: 'belonging and emotional rhythm',
  Mercury: 'curiosity and dialogue',
  Venus: 'grace and reciprocity',
  Mars: 'initiative and candid drive',
  Jupiter: 'breadth and optimism',
  Saturn: 'craft and steady structure',
  Uranus: 'originality and fresh momentum',
  Neptune: 'imagination and soft atmosphere',
  Pluto: 'depth and lasting renewal',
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
  const headline = `${pA} ${aA} × ${pB} ${aB}`;
  if (pA === pB) {
    return {
      headline,
      body: `Along this latitude band, ${pA} speaks twice—linking ${PARAN_ANGLE_VERBS[aA]} with ${PARAN_ANGLE_VERBS[aB]}. Themes of ${PARAN_PLANET_NOUNS[pA]} tend to echo across both personal posture and surrounding places.`,
    };
  }
  const motifA = PARAN_PLANET_NOUNS[pA];
  const motifB = PARAN_PLANET_NOUNS[pB];
  return {
    headline,
    body: `This crossing weaves ${pA} (${PARAN_ANGLE_VERBS[aA]}) together with ${pB} (${PARAN_ANGLE_VERBS[aB]}). Across this entire parallel of latitude, places invite a distinctive pairing of ${motifA} with ${motifB}—useful as a subtle cultural cue alongside nearby meridian lines.`,
  };
}

const RELOCATED_ASC_NARRATIVES: Record<ZodiacSign, string> = {
  Aries:
    'With Aries rising here, daily life favors brisk starts, straightforward candor, and the freedom to break trail rather than wait for permission.',
  Taurus:
    'With Taurus rising here, your pace naturally steadies around tactile comfort, honest craft, good meals, and unhurried coastal or garden routines.',
  Gemini:
    'With Gemini rising here, curiosity steers the week—expect lively bookshops, quick banter, changing itineraries, and nimble exchanges across neighborhoods.',
  Cancer:
    'With Cancer rising here, places register through warmth, memory, and domestic calm; trusted cafés and quiet residential streets quickly feel like anchors.',
  Leo:
    'With Leo rising here, expressive confidence comes forward more easily, inviting generous storytelling, daylight gatherings, and unmistakable personal style.',
  Virgo:
    'With Virgo rising here, attention sharpens toward craft, thoughtful routines, well-edited spaces, and the quiet satisfaction of learning how things work.',
  Libra:
    'With Libra rising here, aesthetic balance and sociable grace color first impressions, drawing you toward graceful plazas, collaborative art, and fair dialogue.',
  Scorpio:
    'With Scorpio rising here, surface small talk fades in favor of depth, privacy, keen observation, and places with layered history beneath the facade.',
  Sagittarius:
    'With Sagittarius rising here, horizons feel noticeably wider—travel, philosophy, cross-cultural humor, and outdoor vistas spark easy momentum.',
  Capricorn:
    'With Capricorn rising here, composure and long-arc focus rise to the fore, favoring classic architecture, disciplined projects, and earned reliability.',
  Aquarius:
    'With Aquarius rising here, originality breathes freely; eccentric cafés, forward-looking design circles, and spacious independence feel right at home.',
  Pisces:
    'With Pisces rising here, sensory nuance softens the edges of everyday hurry, enriching music, waterfront walks, imagination, and quiet empathy.',
};

const RELOCATED_MC_NARRATIVES: Record<ZodiacSign, string> = {
  Aries:
    'An Aries Midheaven spotlights independent initiative, pioneering ventures, and work that thrives when you move decisively on fresh ideas.',
  Taurus:
    'A Taurus Midheaven rewards tangible craftsmanship, patient stewardship, culinary or visual arts, and steady value built without frantic noise.',
  Gemini:
    'A Gemini Midheaven puts writing, teaching, media, translation, and agile synthesis at the center of how your contributions travel.',
  Cancer:
    'A Cancer Midheaven elevates hospitality, community storytelling, caregiving leadership, and creative projects rooted in shared memory.',
  Leo:
    'A Leo Midheaven brings warmth and unmistakable visibility to public roles—ideal for presenting, directing, performing, or championing heart-led work.',
  Virgo:
    'A Virgo Midheaven refines reputation through precision, editorial rigor, research, and practical improvements others quietly rely on.',
  Libra:
    'A Libra Midheaven favors design, diplomacy, curation, partnerships, and spaces where proportion and mutual goodwill shape the outcome.',
  Scorpio:
    'A Scorpio Midheaven draws public focus toward deep investigation, archival craft, psychological insight, and turning complex chapters into clarity.',
  Sagittarius:
    'A Sagittarius Midheaven expands vocation across borders—publishing, education, cultural exchange, and big-picture strategy flourish here.',
  Capricorn:
    'A Capricorn Midheaven underscores enduring architecture, institutional leadership, and patient mastery designed to stand well past a single season.',
  Aquarius:
    'An Aquarius Midheaven points toward inventive systems, civic design, collective networks, and work that reimagines outdated conventions.',
  Pisces:
    'A Pisces Midheaven frames public life through cinema, sound, compassionate service, and poetic work that communicates beyond literal headlines.',
};

export function getRelocatedSignNarrative(sign: ZodiacSign, angle: 'ASC' | 'MC'): string {
  return angle === 'ASC' ? RELOCATED_ASC_NARRATIVES[sign] : RELOCATED_MC_NARRATIVES[sign];
}

const TRANSIT_CHAPTER_NOTES: Record<Planet, Record<Angle, string>> = {
  Sun: {
    MC: 'A brief daylight spotlight on visible goals, presentations, and taking pride in current work.',
    IC: 'A quiet seasonal check-in around home comfort, sunlight, and personal recovery.',
    ASC: 'A crisp refresh of personal pace, vitality, and how you introduce your current chapter.',
    DSC: 'A warm window for shared enthusiasm, collaboration, and straightforward dialogue.',
  },
  Moon: {
    MC: 'Everyday mood and public responsibilities briefly overlap; honor shifting energy calmly.',
    IC: 'A restorative pause suited to cooking simply, resting well, and tending private space.',
    ASC: 'Heightened sensory awareness makes ambient light, neighborhoods, and routines stand out.',
    DSC: 'Gentle hospitality and attentive listening set the tone in one-on-one company.',
  },
  Mercury: {
    MC: 'Timely writing, pitching, or learning moments sharpen how your ideas land publicly.',
    IC: 'A thoughtful stretch for journaling, reorganizing records, and clarifying home plans.',
    ASC: 'Quick conversations, curious detours, and fresh errands spark nimble insight.',
    DSC: 'Constructive feedback and lively back-and-forth clear up small misunderstandings.',
  },
  Venus: {
    MC: 'Pleasant creative momentum highlights aesthetic polish, gracious hosting, and warm rapport.',
    IC: 'A lovely cue for beautifying your living space and savoring unhurried evenings indoors.',
    ASC: 'Ease, style, and small sensory pleasures feel effortless to notice and share.',
    DSC: 'Affectionate reciprocity and artful conversation soften busy weeks into memorable meals.',
  },
  Mars: {
    MC: 'Focused drive accelerates visible milestones; temper urgency with steady pacing.',
    IC: 'Restless domestic energy channels best into reorganizing rooms, hiking, or clearing clutter.',
    ASC: 'Brisk stamina invites active outings, candid decisions, and bold first steps.',
    DSC: 'Spirited contrast sparks honest negotiations when both sides respect clear boundaries.',
  },
  Jupiter: {
    MC: 'An expansive chapter opening wider horizons in vocation, teaching, publishing, or cross-cultural reach.',
    IC: 'Generous shelter energy favors roomier surroundings, welcoming hospitality, and renewed optimism at home.',
    ASC: 'Buoyant perspective encourages longer journeys, open curiosity, and welcoming invitations.',
    DSC: 'Memorable introductions and generous collaborations bring fresh breadth to your map.',
  },
  Saturn: {
    MC: 'A formative season for distilling ambition, strengthening craft, and committing to durable standards.',
    IC: 'Quiet structural work around foundations, simplicity, and realistic long-term roots.',
    ASC: 'Measured discipline trims distractions so posture, routines, and priorities grow clearer.',
    DSC: 'Honest agreements and steady follow-through deepen relationships built for longevity.',
  },
  Uranus: {
    MC: 'Unexpected pivots refresh creative direction, inviting original formats and agile experimentation.',
    IC: 'Shifting definitions of home spark creative upgrades, flexible stays, or freeing old habits.',
    ASC: 'A brisk electric breeze invites candid self-expression and unscripted detours.',
    DSC: 'Unconventional voices rearrange familiar expectations and bring lively sparks of novelty.',
  },
  Neptune: {
    MC: 'Imaginative nuance softens rigid metrics—music, film, and contemplative design speak louder; keep terms written clearly.',
    IC: 'Dreamy sanctuary tones favor waterfront rest, creative reflection, and gentle sleep rituals.',
    ASC: 'Porous sensitivity enriches artistic absorption; simple daily boundaries keep focus lucid.',
    DSC: 'Poetic empathy softens connections; pair wonder with steady, grounded observation.',
  },
  Pluto: {
    MC: 'A deep chapter of editing away superficial roles in favor of focused, enduring substance.',
    IC: 'Slow inner excavation helps retire outgrown domestic patterns and rebuild quiet resilience.',
    ASC: 'Concentrated presence cuts through surface noise, inviting honest reinvention.',
    DSC: 'Candid encounters strip away polite gloss and invite lasting mutual understanding.',
  },
};

export function getTransitNarrative(planet: Planet, angle: Angle): string {
  return TRANSIT_CHAPTER_NOTES[planet][angle];
}

const DIM_PLAIN_LABEL: Record<Dimension, string> = {
  Career: 'work and creative visibility',
  Love: 'connection and companionship',
  Wealth: 'momentum and opportunity',
  Peace: 'rest, calm, and restoration',
  Nomad: 'curiosity and movement',
};

const DIM_VIBE_TAGS: Record<Dimension, string> = {
  Career: 'Creative Momentum',
  Love: 'Warm Connection',
  Wealth: 'Open Horizons',
  Peace: 'Restorative Calm',
  Nomad: 'Restless Discovery',
};

/**
 * Plain-English "Start with the answer" summary for any scored destination.
 * Written strictly for cultural reflection and exploratory inspiration.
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
  const secondDim = rankedDims[1][0];
  const primaryInf = score.influences[0];
  const cityName = score.city.name;
  const vibeTag = score.city.vibe ?? DIM_VIBE_TAGS[topDim];

  if (primaryInf) {
    const interp = getLineInterpretation(primaryInf.planet, primaryInf.angle);
    const distRounded = Math.round(primaryInf.distanceKm);
    const proximity =
      distRounded < 80
        ? `right along your ${primaryInf.planet} ${primaryInf.angle} line (${distRounded} km)`
        : `within orb of your ${primaryInf.planet} ${primaryInf.angle} line (${distRounded} km)`;
    const toneLead =
      score.overallScore >= 72
        ? `${cityName} stands out clearly for ${DIM_PLAIN_LABEL[topDim]} and ${DIM_PLAIN_LABEL[secondDim]}`
        : score.overallScore >= 58
          ? `${cityName} brings a textured blend for ${DIM_PLAIN_LABEL[topDim]}`
          : `${cityName} offers a lively, growth-oriented contrast around ${DIM_PLAIN_LABEL[topDim]}`;
    return {
      verdict: `${toneLead}, sitting ${proximity}. ${interp.theme}.`,
      vibeTag,
      watchOut: interp.watchouts,
    };
  }

  const closest = score.closestLine;
  if (closest) {
    const interp = getLineInterpretation(closest.planet, closest.angle);
    const distRounded = Math.round(closest.distanceKm);
    return {
      verdict: `${cityName} sits outside the tight 350 km line orb—so daily life feels calm and unforced here, with a gentle echo from ${closest.planet} ${closest.angle} (${distRounded} km away).`,
      vibeTag: score.city.vibe ?? 'Balanced Canvas',
      watchOut: `Because no major line passes directly overhead, rely on lived climate, budget, and community fit alongside this subtle backdrop. ${interp.watchouts}`,
    };
  }

  return {
    verdict: `${cityName} reads as an open, neutral canvas in this chart, ideal for shaping routines around practical comfort rather than heightened planetary contrast.`,
    vibeTag: score.city.vibe ?? 'Neutral Canvas',
    watchOut:
      'Use planetary maps as reflective travel inspiration rather than fixed rules—on-the-ground visits always carry the final word.',
  };
}
