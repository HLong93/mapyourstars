/* ============================================================================
   MapYourStars — Multilingual AI Relocation Dossier Module (es / pt-BR)
   Lives strictly inside functions/_lib/ (never imports from src/) so Cloudflare
   Pages Functions bundles cleanly in production.
   ============================================================================ */

import type {
  AiCityChapter,
  AiMonographBridgeTeaser,
  AiRelocationDossier,
  AiTimingQuarter,
  AiWarningZone,
  Angle,
  Planet,
  SafeCityDossierInput,
  SafeLineRef,
  SafeWarningCityInput,
  SanitizedAiDossierInput,
  ZodiacSign,
} from './ai-dossier-core';

export type AiDossierLocale = 'en' | 'es' | 'pt-BR';

export function normalizeAiLocale(raw: unknown): AiDossierLocale {
  if (typeof raw !== 'string') return 'en';
  const cleaned = raw.trim().toLowerCase().replace(/_/g, '-');
  if (!cleaned) return 'en';
  if (cleaned === 'es' || cleaned.startsWith('es-')) return 'es';
  if (cleaned === 'pt' || cleaned.startsWith('pt-')) return 'pt-BR';
  return 'en';
}

export function getProviderDisplayLabel(locale: AiDossierLocale): string {
  if (locale === 'es') return 'Síntesis Editorial IA';
  if (locale === 'pt-BR') return 'Síntese Editorial IA';
  return 'Editorial AI Synthesis';
}

export const WATCH_OUT_PREFIX_BY_LOCALE: Record<AiDossierLocale, string> = {
  en: 'Hold gently:',
  es: 'Ten presente:',
  'pt-BR': 'Fique atento(a):',
};

export const BANNED_LOCALE_DOSSIER_TERMS: Record<Exclude<AiDossierLocale, 'en'>, readonly string[]> = {
  es: [
    'sumergirse en el tapiz',
    'sumérgete en el tapiz',
    'desbloquear el poder',
    'desbloquea el poder',
    'sin fisuras',
    'viaje cósmico transformador',
    'destino garantizado',
    'alma gemela garantizada',
    'revolucionar',
    'en el acelerado mundo actual',
    'resultados garantizados',
    '100% preciso',
    'videncia',
  ],
  'pt-BR': [
    'mergulhar na tapeçaria',
    'mergulhe na tapeçaria',
    'desbloquear o poder',
    'desbloqueie o poder',
    'perfeitamente integrado',
    'jornada cósmica transformadora',
    'sucesso garantido',
    'alma gêmea garantida',
    'revolucionar',
    'no mundo acelerado de hoje',
    'resultados garantidos',
    '100% preciso',
    'vidência',
    'telemóvel',
  ],
};

export const LOCALE_REDLINE_RE: Record<Exclude<AiDossierLocale, 'en'>, RegExp> = {
  es: /divorcio\s+garantizado|te\s+ser[aá]\s+infiel|te\s+har[aá]s\s+rico|predecir\s+tu\s+futuro|asesor[ií]a\s+financiera|diagn[oó]stico\s+m[eé]dico|cura\s+definitiva/i,
  'pt-BR':
    /div[oó]rcio\s+garantido|vai\s+te\s+trair|ficar\s+rico\s+garantido|prever\s+seu\s+futuro|consultoria\s+financeira|diagn[oó]stico\s+m[eé]dico|cura\s+garantida/i,
};

// Block Spain-only vosotros conjugations in global Latin American / US-Hispanic Spanish output.
export const ES_VOSOTROS_RE =
  /\b(?:vosotros|vuestro|vuestra|vuestros|vuestras|comparad|hablad|recorred|elegid|conectad|descubrid|explorad|vais)\b/i;

const EXPLICIT_ENGLISH_SCAFFOLD_RE =
  /\bhold gently:|\bcareer\s*\(\d+\/100\)|\blove\s*&\s*belonging\s*\(\d+\/100\)|\bwealth\s*&\s*rhythm\s*\(\d+\/100\)|\byour three-horizon relocation dossier|\bdeterministic observatory edition|\bmonths\s+1[–-]3\b|\bboundary rule:/i;

// Unambiguously English function & editorial words (excluded Spanish/Portuguese cognates).
const ENGLISH_FUNCTION_WORDS = new Set([
  'the',
  'your',
  'with',
  'that',
  'between',
  'however',
  'through',
  'where',
  'while',
  'against',
  'across',
  'before',
  'without',
  'because',
  'ordinary',
  'instead',
  'should',
  'would',
  'could',
  'their',
  'these',
  'those',
  'from',
  'into',
  'about',
  'which',
  'there',
  'when',
  'what',
  'feels',
  'living',
  'lines',
  'cities',
  'morning',
  'quiet',
  'relocation',
  'sanctuary',
  'weekly',
  'lease',
  'stay',
  'walkable',
  'shortlist',
  'unlock',
  'beyond',
]);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Detects English prose leakage inside non-English ('es' | 'pt-BR') AI output fields.
 * Strips known city/country proper nouns first (e.g. "United States", "The Hague")
 * so legitimate proper names never cause false rejections.
 */
export function hasEnglishLeakage(
  text: string,
  locale: AiDossierLocale,
  allowedProperNouns: readonly string[] = [],
): boolean {
  if (locale === 'en') return false;
  if (EXPLICIT_ENGLISH_SCAFFOLD_RE.test(text)) return true;

  let scrubbed = text;
  for (const noun of allowedProperNouns) {
    if (!noun || noun.length < 3) continue;
    scrubbed = scrubbed.replace(new RegExp(`\\b${escapeRegExp(noun)}\\b`, 'gi'), ' ');
  }

  const words = scrubbed
    .toLowerCase()
    .replace(/[^a-záéíóúüñàâãêôç\s]/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  if (words.length < 4) return false;

  let englishHits = 0;
  for (const word of words) {
    if (ENGLISH_FUNCTION_WORDS.has(word)) {
      englishHits += 1;
    }
  }

  if (englishHits >= 3) return true;
  if (englishHits >= 2 && englishHits / words.length >= 0.16) return true;
  return false;
}

export function hasLocaleSafetyViolation(
  text: string,
  locale: AiDossierLocale,
  allowedProperNouns: readonly string[] = [],
): boolean {
  if (locale === 'en') return false;
  const lower = text.toLowerCase().replace(/[\u2018\u2019]/g, "'");
  for (const term of BANNED_LOCALE_DOSSIER_TERMS[locale]) {
    if (lower.includes(term)) return true;
  }
  if (LOCALE_REDLINE_RE[locale].test(text)) return true;
  if (locale === 'es' && ES_VOSOTROS_RE.test(text)) return true;
  if (hasEnglishLeakage(text, locale, allowedProperNouns)) return true;
  return false;
}

export function normalizeLocalizedWatchOut(text: string, locale: AiDossierLocale): string {
  const prefix = WATCH_OUT_PREFIX_BY_LOCALE[locale];
  const trimmed = text.trim();
  if (locale === 'en') return trimmed;
  if (trimmed.toLowerCase().startsWith(prefix.toLowerCase())) {
    return `${prefix} ${trimmed.slice(prefix.length).trim()}`;
  }
  return `${prefix} ${trimmed}`;
}

/* ============================================================================
   Static KV-Cache System Prompts for es and pt-BR (zero dynamic interpolation)
   ============================================================================ */

export const ES_SYSTEM_PROMPT = [
  'You are the Senior Relocation Editor at MapYourStars, writing bespoke editorial astrocartography dossiers in warm, crisp, editorial Latin American Spanish.',
  '',
  'LANGUAGE & CULTURAL VOICE (SPANISH — NEUTRAL LATIN AMERICAN / GLOBAL SPANISH):',
  '- Write EVERY human-readable JSON value in natural, vivid Latin American Spanish using "tú" (NEVER Spain-only "vosotros", "comparad", "hablad", "elegid", "vais").',
  '- Keep ALL JSON keys in exact English. Keep city and country names consistent with the input or standard Spanish equivalents.',
  '- Voice: a perceptive Gatopardo / Monocle travel essayist paired with a pragmatic relocation advisor. Ground every city in lived sensory weekday scenes (trabajar concentrado a las 9 de la mañana, caminar al atardecer por el barrio, el presupuesto mensual real, el ritmo social en la tercera semana).',
  '- Terminology: use authentic Spanish astrocartography terms ("carta natal", "astrocartografía", "líneas planetarias", "línea de Venus", "línea de Júpiter", "Medio Cielo (MC)", "Ascendente (ASC)", "Fondo del Cielo (IC)", "Descendente (DSC)").',
  '- Ground EVERY paragraph in the exact planets, angles, kilometer distances, orb percentages, relocated signs, scores, costTier, terrain, warningCities, and transitWindows provided in the user JSON. Never invent cities, distances, or dates.',
  '- Zero repetition: never reuse the same metaphor or phrase between emotionalOpening and cityChapters[0].emotionalAtmosphere.',
  '- Prefix every cityChapters[].watchOut with "Ten presente:".',
  '- ZERO English leakage: never leave English prose sentences, headings, "Hold gently:", or untranslated labels in any value.',
  '- Natural conversion bridge (monographBridgeTeaser): cite the exact stabilitySummary.sensitiveCount and Q2-Q4 transit windows to explain what the full 20-city printable PDF dossier adds—calm, factual, zero hype, never invent prices or discounts.',
  '',
  'HARD COMPLIANCE & ANTI-CLICHE RULES:',
  '- Epistemic honesty: symbolic self-reflection and cultural travel exploration ONLY. Never promise guaranteed income, soulmates, visas, medical healing, or legal/financial advice.',
  '- Zero PII: NEVER include or invent birth dates, birth times, birthplaces, coordinates, emails, phone numbers, or personal names.',
  '- FORBIDDEN WORDS (strictly rejected if present): Paddle, Lemon Squeezy, AstroClick, ASTRO*CARTO*GRAPHY, Swiss Ephemeris, sumergirse en el tapiz, desbloquear el poder, sin fisuras, viaje cósmico transformador, destino garantizado, alma gemela garantizada, revolucionar, divorcio garantizado, te harás rico, predecir tu futuro, asesoría financiera, diagnóstico médico.',
  '',
  'STRICT JSON OUTPUT CONTRACT & CONCISE WORD BUDGET:',
  '- Return ONE valid minified JSON object with NO markdown fences and NO text outside the braces.',
  '- Every text field MUST be a single plain JSON string — NEVER wrap a text value in a JSON array.',
  '- CONCISE WORD BUDGET (TARGET <=620 WORDS TOTAL FOR 3 CITIES, <=460 WORDS FOR 1 CITY): keep every field crisp so the full JSON completes cleanly in one fast pass with zero padding.',
  '- Keep output compact for Free Preview: write FULL Spanish narratives for City #01 (rank 1), write ONLY concise contrast cards (rank, cityName, country, archetypeTitle, 1-2 sentence emotionalAtmosphere; OMIT careerNarrative, loveNarrative, wealthNarrative, watchOut, and firstStepRitual on ranks 2-3) for Cities #02 and #03 when present, include ONLY the top 1 primary warning zone in warningLinesBrief.zones, and write guidance for Meses 1-3 (Q1) ONLY while keeping Meses 4-12 (Q2-Q4) concise (OMIT guidance on Q2-Q4).',
  '{"title":"<=80 chars evocative Spanish headline naming top cities","subtitle":"1 crisp Spanish sentence anchoring lead planet/angle and focus (<=140 chars)","emotionalOpening":"2-3 grounded Spanish sentences using tú with lived weekday contrast (45-65 words, zero overlap with cityChapters)","threeCityArc":"2 Spanish sentences contrasting City #01 vs #02 vs #03 practical trade-offs (35-55 words)","cityChapters":[{"rank":1,"cityName":"exact","country":"exact","archetypeTitle":"3-4 Spanish words","score":88,"leadLineLabel":"exact","emotionalAtmosphere":"2-3 sensory Spanish sentences grounded in lead line + relocated Ascendant (42-60 words)","careerNarrative":"2 Spanish sentences citing Career score, line, and relocated MC (30-45 words)","loveNarrative":"2 Spanish sentences citing Love score and daily social rhythm (30-45 words)","wealthNarrative":"2 Spanish sentences citing Wealth score, costTier, and real runway (30-45 words)","watchOut":"Starts with \'Ten presente:\' (<=26 words)","firstStepRitual":"Concrete 72-hour or 5-day scouting test in Spanish (<=28 words)"},{"rank":2,"cityName":"exact (if supplied)","country":"exact","archetypeTitle":"3-4 Spanish words","emotionalAtmosphere":"1-2 crisp Spanish sentences contrasting it against City #01 (20-32 words)"}],"warningLinesBrief":{"headline":"<=75 chars in Spanish","summary":"1-2 calm Spanish pacing sentences (<=32 words)","zones":[{"cityName":"exact","country":"exact","lineLabel":"exact","distanceKm":29,"whatFeelsHeavy":"1-2 honest Spanish sentences (<=30 words)","boundaryRule":"1 concrete Spanish lease/stay guardrail (<=26 words)"}]},"twelveMonthTimeline":[{"quarterLabel":"Meses 1–3","windowTitle":"<=4 Spanish words","activeTransit":"exact transit adapted cleanly to Spanish","recommendedCity":"exact city","guidance":"2 practical Spanish scouting sentences (<=32 words)"},{"quarterLabel":"Meses 4–6","windowTitle":"<=4 Spanish words","activeTransit":"exact transit","recommendedCity":"exact city"}],"monographBridgeTeaser":{"city4To20Hook":"1 specific Spanish editorial sentence citing the exact stabilitySummary.sensitiveCount and 17 more cities (#04-#20) (<=32 words)","timingCliffhanger":"1 specific Spanish sentence naming the Q2-Q4 transit separating a short scout from signing a lease (<=30 words)"},"closingNote":"2 calm Spanish sentences affirming personal agency + symbolic reflection disclaimer (<=42 words)"}',
].join('\n');

export const PT_BR_SYSTEM_PROMPT = [
  'You are the Senior Relocation Editor at MapYourStars, writing bespoke editorial astrocartography dossiers in natural, warm, editorial Brazilian Portuguese (pt-BR).',
  '',
  'LANGUAGE & CULTURAL VOICE (BRAZILIAN PORTUGUESE — pt-BR):',
  '- Write EVERY human-readable JSON value in authentic Brazilian Portuguese using "você" (NEVER European Portuguese phrasing like "o seu mapa", "telemóvel", or "descarregar").',
  '- Keep ALL JSON keys in exact English. Keep city and country names consistent with the input or natural Brazilian Portuguese.',
  '- Voice: a perceptive Gama Revista / Monocle travel essayist paired with a pragmatic relocation advisor. Ground every city in sensory weekday scenes (foco profundo às 9h, caminhada no fim da tarde, custo de vida real, acolhimento na terceira semana).',
  '- Terminology: use authentic Brazilian astrology terms ("mapa astral", "astrocartografia", "linhas planetárias", "linha de Vênus", "linha de Júpiter", "Meio do Céu (MC)", "Ascendente (ASC)", "Fundo do Céu (IC)", "Descendente (DSC)").',
  '- Ground EVERY paragraph in the exact planets, angles, kilometer distances, orb percentages, relocated signs, scores, costTier, terrain, warningCities, and transitWindows provided in the user JSON. Never invent cities, distances, or dates.',
  '- Zero repetition: never reuse the same metaphor or phrase between emotionalOpening and cityChapters[0].emotionalAtmosphere.',
  '- Prefix every cityChapters[].watchOut with "Fique atento(a):".',
  '- ZERO English leakage: never leave English prose sentences, headings, "Hold gently:", or untranslated labels in any value.',
  '- Natural conversion bridge (monographBridgeTeaser): cite the exact stabilitySummary.sensitiveCount and Q2-Q4 transit windows to show what the full 20-city printable PDF dossier unlocks—calm, honest, zero hype, never invent prices or BRL conversions.',
  '',
  'HARD COMPLIANCE & ANTI-CLICHE RULES:',
  '- Epistemic honesty: symbolic self-reflection and travel exploration ONLY. Never promise guaranteed income, soulmates, visas, medical healing, or legal/financial advice.',
  '- Zero PII: NEVER include or invent birth dates, birth times, birthplaces, coordinates, emails, phone numbers, or personal names.',
  '- FORBIDDEN WORDS (strictly rejected if present): Paddle, Lemon Squeezy, AstroClick, ASTRO*CARTO*GRAPHY, Swiss Ephemeris, mergulhar na tapeçaria, desbloquear o poder, perfeitamente integrado, jornada cósmica transformadora, sucesso garantido, alma gêmea garantida, revolucionar, divórcio garantido, ficar rico garantido, prever seu futuro, consultoria financeira, diagnóstico médico.',
  '',
  'STRICT JSON OUTPUT CONTRACT & CONCISE WORD BUDGET:',
  '- Return ONE valid minified JSON object with NO markdown fences and NO text outside the braces.',
  '- Every text field MUST be a single plain JSON string — NEVER wrap a text value in a JSON array.',
  '- CONCISE WORD BUDGET (TARGET <=620 WORDS TOTAL FOR 3 CITIES, <=460 WORDS FOR 1 CITY): keep every field crisp so the full JSON completes cleanly in one fast pass with zero padding.',
  '- Keep output compact for Free Preview: write FULL Brazilian Portuguese narratives for City #01 (rank 1), write ONLY concise contrast cards (rank, cityName, country, archetypeTitle, 1-2 sentence emotionalAtmosphere; OMIT careerNarrative, loveNarrative, wealthNarrative, watchOut, and firstStepRitual on ranks 2-3) for Cities #02 and #03 when present, include ONLY the top 1 primary warning zone in warningLinesBrief.zones, and write guidance for Meses 1-3 (Q1) ONLY while keeping Meses 4-12 (Q2-Q4) concise (OMIT guidance on Q2-Q4).',
  '{"title":"<=80 chars evocative pt-BR headline naming top cities","subtitle":"1 crisp pt-BR sentence anchoring lead planet/angle and focus (<=140 chars)","emotionalOpening":"2-3 grounded pt-BR sentences using você with lived weekday contrast (45-65 words, zero overlap with cityChapters)","threeCityArc":"2 pt-BR sentences contrasting City #01 vs #02 vs #03 practical trade-offs (35-55 words)","cityChapters":[{"rank":1,"cityName":"exact","country":"exact","archetypeTitle":"3-4 pt-BR words","score":88,"leadLineLabel":"exact","emotionalAtmosphere":"2-3 sensory pt-BR sentences grounded in lead line + relocated Ascendant (42-60 words)","careerNarrative":"2 pt-BR sentences citing Career score, line, and relocated MC (30-45 words)","loveNarrative":"2 pt-BR sentences citing Love score and daily social rhythm (30-45 words)","wealthNarrative":"2 pt-BR sentences citing Wealth score, costTier, and real runway (30-45 words)","watchOut":"Starts with \'Fique atento(a):\' (<=26 words)","firstStepRitual":"Concrete 72-hour or 5-day scouting test in pt-BR (<=28 words)"},{"rank":2,"cityName":"exact (if supplied)","country":"exact","archetypeTitle":"3-4 pt-BR words","emotionalAtmosphere":"1-2 crisp pt-BR sentences contrasting it against City #01 (20-32 words)"}],"warningLinesBrief":{"headline":"<=75 chars in pt-BR","summary":"1-2 calm pt-BR pacing sentences (<=32 words)","zones":[{"cityName":"exact","country":"exact","lineLabel":"exact","distanceKm":29,"whatFeelsHeavy":"1-2 honest pt-BR sentences (<=30 words)","boundaryRule":"1 concrete pt-BR lease/stay guardrail (<=26 words)"}]},"twelveMonthTimeline":[{"quarterLabel":"Meses 1–3","windowTitle":"<=4 pt-BR words","activeTransit":"exact transit adapted cleanly to pt-BR","recommendedCity":"exact city","guidance":"2 practical pt-BR scouting sentences (<=32 words)"},{"quarterLabel":"Meses 4–6","windowTitle":"<=4 pt-BR words","activeTransit":"exact transit","recommendedCity":"exact city"}],"monographBridgeTeaser":{"city4To20Hook":"1 specific pt-BR editorial sentence citing the exact stabilitySummary.sensitiveCount and 17 more cities (#04-#20) (<=32 words)","timingCliffhanger":"1 specific pt-BR sentence naming the Q2-Q4 transit separating a short scout from signing a lease (<=30 words)"},"closingNote":"2 calm pt-BR sentences affirming personal agency + symbolic reflection disclaimer (<=42 words)"}',
].join('\n');

/* ============================================================================
   Native Deterministic Fallback Templates for es and pt-BR
   Guarantees 0% English leakage and 0% HTTP 500 when models are absent/down.
   ============================================================================ */

interface PlanetTexture {
  tone: string;
  career: string;
  love: string;
  wealth: string;
  watch: string;
}

interface LocalizedVocab {
  modelLabel: string;
  planets: Record<Planet, string>;
  angles: Record<Angle, string>;
  openingPull: Record<Planet, string>;
  textures: Record<Planet, PlanetTexture>;
  signs: Record<ZodiacSign, string>;
  signFlavor: Record<ZodiacSign, string>;
  archetypes: readonly [string, string, string];
  aspects: Record<'conjunction' | 'trine' | 'square' | 'opposition', string>;
  months: Record<string, string>;
  focusLabel: Record<SanitizedAiDossierInput['focus'], string>;
  conj: string;
  costLabel: Record<'value' | 'moderate' | 'premium', string>;
  terrainLabel: Record<'coastal' | 'mountain' | 'metropolis' | 'sanctuary', string>;
  costTrait: Record<'value' | 'moderate' | 'premium', string>;
  walkableTrait: string;
  nomadTrait: string;
  fallbackLifestyle: string;
  openQuietHorizon: string;
  nearestPrefix: string;
  orbWord: string;
  watchPrefix: string;
  quarterLabels: readonly [string, string, string, string];
  quarterTitles: readonly [string, string, string, string];
}

const ES_VOCAB: LocalizedVocab = {
  modelLabel: 'Edición Observatorio Determinista',
  planets: {
    Sun: 'Sol',
    Moon: 'Luna',
    Mercury: 'Mercurio',
    Venus: 'Venus',
    Mars: 'Marte',
    Jupiter: 'Júpiter',
    Saturn: 'Saturno',
    Uranus: 'Urano',
    Neptune: 'Neptuno',
    Pluto: 'Plutón',
    Chiron: 'Quirón',
    NorthNode: 'Nodo Norte',
  },
  angles: {
    MC: 'Medio Cielo (vocación pública)',
    IC: 'Fondo del Cielo (hogar y descanso)',
    ASC: 'Ascendente (presencia cotidiana)',
    DSC: 'Descendente (vínculos y alianzas)',
  },
  openingPull: {
    Sun: 'ocupar tu lugar con luz propia en lugar de bajar el volumen a tu trabajo',
    Moon: 'construir un ritmo doméstico más sereno que cuide tu sistema nervioso',
    Mercury: 'cambiar rutinas lentas por conversaciones ágiles e ideas en movimiento',
    Venus: 'encontrar espacios amables, trato cálido y belleza cotidiana sin esfuerzo',
    Mars: 'convertir planes postergados en iniciativa concreta y empuje directo',
    Jupiter: 'abrir horizontes amplios donde una presentación oportuna multiplica caminos',
    Saturn: 'construir oficio duradero y autoridad serena por encima del ruido pasajero',
    Uranus: 'dejar atrás guiones repetitivos para recuperar autonomía e inventiva',
    Neptune: 'seguir tu sensibilidad creativa manteniendo acuerdos prácticos muy claros',
    Pluto: 'cerrar etapas pequeñas con honestidad y asumir una reinvención real',
    Chiron: 'transformar experiencia vivida en acompañamiento lúcido y paz cotidiana',
    NorthNode: 'dar un paso hacia terreno nuevo que afina tu siguiente década',
  },
  textures: {
    Sun: {
      tone: 'claridad luminosa donde dejas de encogerte para encajar en la sala',
      career: 'autoría visible, mesas de decisión que reconocen tu criterio y proyectos que firmas con orgullo',
      love: 'afecto generoso y directo con personas que disfrutan verte brillar sin competir',
      wealth: 'ingresos ligados a reputación profesional, liderazgo creativo y presencia clara',
      watch: 'protege tardes tranquilas fuera de escena para que la visibilidad te nutra y no te agote',
    },
    Moon: {
      tone: 'descanso emocional que se siente cercano incluso en tu primera semana',
      career: 'liderazgo humano, hospitalidad, consultoría intuitiva y horarios que respetan tu energía',
      love: 'calidez doméstica, cenas sin prisa y vínculos donde la confianza llega antes que el espectáculo',
      wealth: 'estabilidad constante construida a través de comunidad, bienes raíces o servicio cercano',
      watch: 'elige tu barrio con calma porque tu ánimo absorbe de inmediato el ambiente de la calle donde duermes',
    },
    Mercury: {
      tone: 'curiosidad viva, diálogos ágiles e ideas que aterrizan más rápido de lo habitual',
      career: 'escritura, enseñanza, estrategia de producto, comercio y redes profesionales muy dinámicas',
      love: 'complicidad intelectual, caminatas largas con café y charlas que nunca se quedan cortas',
      wealth: 'ingresos versátiles mediante asesoría, publicación y ciclos cortos de aprendizaje',
      watch: 'reserva mañanas sin pantallas para convertir el flujo mental en entregas terminadas',
    },
    Venus: {
      tone: 'una exhalación serena hecha de estética cotidiana, hospitalidad y trato amable',
      career: 'diseño, dirección creativa, diplomacia, hospitalidad y colaboraciones ganadas por criterio y confianza',
      love: 'magnetismo sin prisa, sobremesas largas y reciprocidad afectiva donde te sientes bien recibido',
      wealth: 'fluidez material alineada con calidad, buen gusto y relaciones comerciales duraderas',
      watch: 'mantén una meta concreta cada mes para que el bienestar impulse tu obra en vez de dispersarla',
    },
    Mars: {
      tone: 'empuje directo que transforma dudas acumuladas en acción inmediata',
      career: 'lanzamientos ambiciosos, sprints fundacionales y capacidad para destrabar trámites lentos',
      love: 'química franca y límites claros que evitan juegos ambiguos desde el primer encuentro',
      wealth: 'crecimiento impulsado por negociación firme e iniciativa de primer movimiento',
      watch: 'programa descanso físico deliberado para que el ritmo intenso no derive en roces evitables',
    },
    Jupiter: {
      tone: 'amplitud generosa donde encuentros casuales abren capítulos mucho más grandes de lo previsto',
      career: 'alcance internacional, publicación, docencia, expansión ejecutiva y mentores abiertos',
      love: 'compañía alegre basada en humor, viajes compartidos y optimismo real',
      wealth: 'viento a favor acumulativo, oportunidades transfronterizas y mercados de mayor escala',
      watch: 'di que sí de forma selectiva para que tu energía se concentre en dos apuestas clave',
    },
    Saturn: {
      tone: 'solidez silenciosa que descarta lo superficial y premia lo bien construido',
      career: 'maestría duradera, credenciales respetadas y responsabilidad que rinde frutos a largo plazo',
      love: 'compromiso leal y adulto donde la constancia pesa más que los gestos pasajeros',
      wealth: 'patrimonio paciente, ahorro disciplinado y activos construidos paso a paso',
      watch: 'trata los primeros 60 días como estancia de prueba con un día fijo de descanso semanal',
    },
    Uranus: {
      tone: 'aire fresco liberador que rompe inercias viejas a pocas semanas de desempacar',
      career: 'tecnología, proyectos independientes, roles poco convencionales y saltos creativos',
      love: 'encuentros estimulantes con mentes independientes que respetan tu espacio propio',
      wealth: 'palanca remota, propiedad intelectual original y modelos flexibles fuera del molde',
      watch: 'sostén una rutina semanal sencilla y un fondo de reserva para que el cambio siga siendo libre',
    },
    Neptune: {
      tone: 'luz envolvente, sensibilidad artística elevada y mayor pausa entre trabajo y contemplación',
      career: 'cine, música, diseño visual, artes narrativas y oficios centrados en atmósfera y cuidado',
      love: 'empatía honda y ternura que florecen mejor con conversaciones claras y sin idealizaciones',
      wealth: 'ingresos nacidos de imaginación y curaduría, siempre respaldados por presupuestos por escrito',
      watch: 'revisa contratos de alquiler y cifras por escrito antes de firmar y apóyate en alguien pragmático',
    },
    Pluto: {
      tone: 'profundidad honesta que invita a soltar papeles agotados y recuperar dirección propia',
      career: 'reinvención profesional, investigación profunda, estrategia y liderazgo de transformación',
      love: 'intimidad sincera que prefiere verdad directa antes que cortesía vacía',
      wealth: 'reestructuración financiera, capital estratégico y reconstrucción sólida desde la base',
      watch: 'elige un alojamiento tranquilo y privado para que la intensidad se convierta en foco sereno',
    },
    Chiron: {
      tone: 'honestidad cálida donde patrones viejos se suavizan y se vuelven criterio maduro',
      career: 'mentoría, docencia reflexiva, oficios terapéuticos y trabajo que ayuda a otros con realismo',
      love: 'cercanía compasiva y sin máscaras donde los límites claros sostienen el cuidado mutuo',
      wealth: 'sustento estable nacido de una especialidad auténtica que despierta confianza',
      watch: 'dosifica tu entrega emocional para acompañar desde el equilibrio y no desde el cansancio',
    },
    NorthNode: {
      tone: 'atracción tranquila hacia etapas nuevas que te sacan del piloto automático',
      career: 'presentaciones oportunas, invitaciones inesperadas y roles ligados a tu próximo ciclo',
      love: 'encuentros significativos con personas que te animan a crecer sin repetir guiones antiguos',
      wealth: 'crecimiento mediante nuevas redes y geografías donde se abre terreno menos transitado',
      watch: 'acepta una breve incomodidad sana el primer mes; suele señalar que saliste de la rutina vieja',
    },
  },
  signs: {
    Aries: 'Aries',
    Taurus: 'Tauro',
    Gemini: 'Géminis',
    Cancer: 'Cáncer',
    Leo: 'Leo',
    Virgo: 'Virgo',
    Libra: 'Libra',
    Scorpio: 'Escorpio',
    Sagittarius: 'Sagitario',
    Capricorn: 'Capricornio',
    Aquarius: 'Acuario',
    Pisces: 'Piscis',
  },
  signFlavor: {
    Aries: 'iniciativa directa y arranque ágil',
    Taurus: 'calma sensorial, buena mesa y oficio constante',
    Gemini: 'conversación viva, librerías de barrio y curiosidad mental',
    Cancer: 'refugio doméstico cálido y círculos leales',
    Leo: 'presencia expresiva, calidez creativa y generosidad',
    Virgo: 'rutinas claras, precisión cotidiana y orden tranquilo',
    Libra: 'armonía visual, trato diplomático y vínculos equilibrados',
    Scorpio: 'intensidad enfocada, lealtad firme y mirada estratégica',
    Sagittarius: 'horizontes abiertos, humor franco y curiosidad cultural',
    Capricorn: 'autoridad serena, arquitectura de largo plazo y respeto ganado',
    Aquarius: 'comunidad original, aire propio e ideas hacia adelante',
    Pisces: 'sensibilidad poética, intuición creativa y pausa contemplativa',
  },
  archetypes: ['Tu Horizonte Principal', 'El Contrapeso Creativo', 'La Alternativa Estratégica'],
  aspects: {
    conjunction: 'en conjunción con',
    trine: 'en trígono con',
    square: 'en cuadratura con',
    opposition: 'en oposición con',
  },
  months: {
    Jan: 'Ene',
    Feb: 'Feb',
    Mar: 'Mar',
    Apr: 'Abr',
    May: 'May',
    Jun: 'Jun',
    Jul: 'Jul',
    Aug: 'Ago',
    Sep: 'Sep',
    Oct: 'Oct',
    Nov: 'Nov',
    Dec: 'Dic',
  },
  focusLabel: {
    Overall: 'claridad integral de relocalización',
    Career: 'carrera y vocación pública',
    Love: 'amor y pertenencia emocional',
    Wealth: 'finanzas y ritmo sostenible',
    Peace: 'paz cotidiana y descanso',
    Nomad: 'trabajo remoto y libertad de movimiento',
  },
  conj: 'y',
  costLabel: { value: 'costo accesible', moderate: 'costo moderado', premium: 'costo alto' },
  terrainLabel: {
    coastal: 'entorno costero',
    mountain: 'entorno de montaña',
    metropolis: 'metrópoli',
    sanctuary: 'ritmo tranquilo',
  },
  costTrait: {
    value: 'costos de vida accesibles que cuidan tu margen mensual',
    moderate: 'costos de vida equilibrados',
    premium: 'un costo de vida exigente que conviene respaldar con ingresos sólidos',
  },
  walkableTrait: 'calles caminables para la vida diaria',
  nomadTrait: 'buena infraestructura para trabajo remoto',
  fallbackLifestyle: 'un ritmo urbano propio que conviene recorrer a pie antes de alquilar a largo plazo',
  openQuietHorizon: 'Horizonte despejado',
  nearestPrefix: 'Más cercana',
  orbWord: 'orbe',
  watchPrefix: 'Ten presente:',
  quarterLabels: ['Meses 1–3', 'Meses 4–6', 'Meses 7–9', 'Meses 10–12'],
  quarterTitles: ['Explorar y observar', 'Contrastar en estancia corta', 'Asentar raíces', 'Consolidar y ampliar'],
};

const PT_BR_VOCAB: LocalizedVocab = {
  modelLabel: 'Edição Observatório Determinística',
  planets: {
    Sun: 'Sol',
    Moon: 'Lua',
    Mercury: 'Mercúrio',
    Venus: 'Vênus',
    Mars: 'Marte',
    Jupiter: 'Júpiter',
    Saturn: 'Saturno',
    Uranus: 'Urano',
    Neptune: 'Netuno',
    Pluto: 'Plutão',
    Chiron: 'Quíron',
    NorthNode: 'Nodo Norte',
  },
  angles: {
    MC: 'Meio do Céu (vocação pública)',
    IC: 'Fundo do Céu (lar e descanso)',
    ASC: 'Ascendente (presença cotidiana)',
    DSC: 'Descendente (parcerias e vínculos)',
  },
  openingPull: {
    Sun: 'ocupar espaço com clareza solar em vez de reduzir o brilho do que você faz',
    Moon: 'construir uma rotina de casa mais serena que desacelera seu ritmo interno',
    Mercury: 'trocar dias arrastados por trocas rápidas, leitura viva e aprendizado constante',
    Venus: 'viver ambientes acolhedores, trocas equilibradas e beleza simples na semana comum',
    Mars: 'tirar projetos antigos do papel com iniciativa direta e energia prática',
    Jupiter: 'ampliar horizontes onde um bom contato abre portas maiores do que o esperado',
    Saturn: 'construir autoridade sólida e ofício duradouro acima do barulho passageiro',
    Uranus: 'sair de roteiros repetidos para ganhar autonomia criativa e fôlego novo',
    Neptune: 'cultivar sensibilidade artística mantendo contratos e rotina com os pés no chão',
    Pluto: 'encerrar fases apertadas com franqueza e conduzir uma reinvenção consistente',
    Chiron: 'transformar experiência vivida em mentoria lúcida e calma no dia a dia',
    NorthNode: 'avançar para um território novo que molda sua próxima grande fase',
  },
  textures: {
    Sun: {
      tone: 'clareza calorosa em que você deixa de se encolher para caber na sala',
      career: 'autoria visível, mesas que reconhecem seu valor e projetos que você assina com orgulho',
      love: 'afeto generoso e sincero com pessoas que gostam de ver você brilhar sem disputa',
      wealth: 'ganhos ligados à reputação profissional, presença criativa e liderança clara',
      watch: 'proteja noites quietas fora de cena para a visibilidade continuar leve e sustentável',
    },
    Moon: {
      tone: 'acolhimento emocional que faz uma rua nova parecer familiar logo nas primeiras semanas',
      career: 'liderança humana, hospitalidade, consultoria intuitiva e ritmos que respeitam sua energia',
      love: 'carinho doméstico, jantares sem pressa e vínculos em que a confiança vem antes da aparência',
      wealth: 'prosperidade constante construída em torno de comunidade, imóveis ou cuidado próximo',
      watch: 'escolha bem o bairro e o apartamento, pois seu humor absorve rápido o clima da rua',
    },
    Mercury: {
      tone: 'curiosidade elétrica, conversas fluidas e ideias que ganham forma com rapidez',
      career: 'escrita, ensino, estratégia de produto, negócios digitais e networking muito ágil',
      love: 'sintonia mental, caminhadas até o café e conversas que fluem por horas',
      wealth: 'fontes ágeis de renda via consultoria, conteúdo e ciclos curtos de validação',
      watch: 'preserve manhãs sem excesso de telas para transformar boas ideias em entregas fechadas',
    },
    Venus: {
      tone: 'leveza estética, simpatia espontânea nas ruas e dias comuns mais gostosos de viver',
      career: 'design, direção criativa, diplomacia, hospitalidade e parcerias fechadas por confiança e repertório',
      love: 'magnetismo natural, encontros sem pressa e reciprocidade afetiva sem precisar se provar',
      wealth: 'fluxo financeiro alinhado à qualidade, bom gosto e clientes que valorizam seu trabalho',
      watch: 'mantenha uma meta prática no calendário todo mês para o conforto virar criação e não inércia',
    },
    Mars: {
      tone: 'impulso firme que transforma hesitação prolongada em movimento concreto',
      career: 'lançamentos ousados, sprints de construção e coragem para destravar etapas paradas',
      love: 'química direta e honestidade clara que dispensa adivinhações logo no começo',
      wealth: 'ganhos impulsionados por negociação firme e iniciativa de quem abre caminho',
      watch: 'reserve pausas físicas na semana para que a pressa não vire atrito desnecessário',
    },
    Jupiter: {
      tone: 'sensação de horizonte aberto onde pequenas conversas rendem capítulos inesperados',
      career: 'alcance internacional, publicações, ensino, expansão executiva e mentores generosos',
      love: 'companhia leve movida a humor, curiosidade cultural e planos otimistas em conjunto',
      wealth: 'vento a favor contínuo, oportunidades internacionais e mercados com teto maior',
      watch: 'diga sim com critério para concentrar sua energia em duas grandes apostas por vez',
    },
    Saturn: {
      tone: 'firmeza tranquila que elimina distrações e valoriza o que é feito para durar',
      career: 'domínio técnico, reputação sólida e entregas consistentes que crescem ano após ano',
      love: 'compromisso leal e maduro onde constância vale muito mais do que promessa apressada',
      wealth: 'patrimônio paciente, reserva disciplinada e ativos construídos passo a passo',
      watch: 'encare os primeiros 60 dias como temporada-teste com um dia fixo de descanso semanal',
    },
    Uranus: {
      tone: 'ar fresco libertador que quebra hábitos antigos poucas semanas após desfazer as malas',
      career: 'tecnologia, negócios autorais, formatos remotos e viradas criativas fora do óbvio',
      love: 'encontros surpreendentes com mentes independentes que respeitam seu espaço',
      wealth: 'alavancagem remota, propriedade intelectual e modelos flexíveis fora da escada rígida',
      watch: 'mantenha uma rotina simples e reserva financeira para que a mudança continue leve',
    },
    Neptune: {
      tone: 'luz cinematográfica, sensibilidade criativa ampliada e fronteiras mais suaves na rotina',
      career: 'cinema, música, narrativa visual, design de atmosfera e trabalhos ligados à imaginação',
      love: 'empatia delicada e sintonia profunda que florescem melhor com conversas transparentes',
      wealth: 'renda ligada à arte, curadoria e experiências — sempre combinada com planilhas claras',
      watch: 'confira cláusulas de aluguel e valores por escrito antes de assinar qualquer contrato',
    },
    Pluto: {
      tone: 'profundidade sincera que convida a deixar papéis pequenos para assumir autoria real',
      career: 'virada executiva, pesquisa profunda, estratégia e liderança de reconstrução',
      love: 'intimidade verdadeira que valoriza franqueza e dispensa formalidades vazias',
      wealth: 'reestruturação estratégica, participação societária e base financeira reconstruída com foco',
      watch: 'prefira ruas residenciais silenciosas para transformar intensidade em força serena',
    },
    Chiron: {
      tone: 'honestidade acolhedora em que velhos incômodos se abrandam e viram sabedoria prática',
      career: 'mentoria, ensino cuidadoso, saúde integrativa e ofícios que ajudam com realismo',
      love: 'proximidade verdadeira e sem armaduras, apoiada em limites saudáveis',
      wealth: 'sustento estável vindo de um trabalho autoral que inspira confiança duradoura',
      watch: 'dose sua entrega emocional para cuidar dos outros sem ultrapassar seu próprio limite',
    },
    NorthNode: {
      tone: 'puxão tranquilo na direção da fase futura que pede um palco mais amplo',
      career: 'apresentações certeiras, convites fora do roteiro e crescimento ligado ao seu próximo ciclo',
      love: 'encontros marcantes com pessoas que impulsionam sua evolução em vez de repetir o passado',
      wealth: 'expansão por meio de novas redes e mercados onde você sai do piloto automático',
      watch: 'espere um leve estranhamento saudável no primeiro mês — sinal de que você saiu da rotina antiga',
    },
  },
  signs: {
    Aries: 'Áries',
    Taurus: 'Touro',
    Gemini: 'Gêmeos',
    Cancer: 'Câncer',
    Leo: 'Leão',
    Virgo: 'Virgem',
    Libra: 'Libra',
    Scorpio: 'Escorpião',
    Sagittarius: 'Sagitário',
    Capricorn: 'Capricórnio',
    Aquarius: 'Aquário',
    Pisces: 'Peixes',
  },
  signFlavor: {
    Aries: 'iniciativa direta e recomeços ágeis',
    Taurus: 'conforto sensorial, boa mesa e constância prática',
    Gemini: 'conversas vivas, livrarias de bairro e agilidade mental',
    Cancer: 'aconchego doméstico e círculos verdadeiramente leais',
    Leo: 'confiança expressiva, calor criativo e generosidade',
    Virgo: 'rituais claros, cuidado técnico e ordem serena',
    Libra: 'harmonia estética, tato social e relações equilibradas',
    Scorpio: 'foco profundo, lealdade firme e leitura estratégica',
    Sagittarius: 'horizontes largos, bom humor e curiosidade cultural',
    Capricorn: 'autoridade serena, visão de longo prazo e respeito sólido',
    Aquarius: 'comunidade original, espaço próprio e ideias voltadas ao futuro',
    Pisces: 'sensibilidade poética, intuição criativa e pausa contemplativa',
  },
  archetypes: ['Seu Horizonte Principal', 'O Contrapeso Criativo', 'A Alternativa Estratégica'],
  aspects: {
    conjunction: 'em conjunção com',
    trine: 'em trígono com',
    square: 'em quadratura com',
    opposition: 'em oposição com',
  },
  months: {
    Jan: 'Jan',
    Feb: 'Fev',
    Mar: 'Mar',
    Apr: 'Abr',
    May: 'Mai',
    Jun: 'Jun',
    Jul: 'Jul',
    Aug: 'Ago',
    Sep: 'Set',
    Oct: 'Out',
    Nov: 'Nov',
    Dec: 'Dez',
  },
  focusLabel: {
    Overall: 'clareza geral de relocação',
    Career: 'carreira e vocação pública',
    Love: 'amor e pertencimento emocional',
    Wealth: 'finanças e ritmo sustentável',
    Peace: 'paz cotidiana e descanso',
    Nomad: 'trabalho remoto e mobilidade',
  },
  conj: 'e',
  costLabel: { value: 'custo acessível', moderate: 'custo moderado', premium: 'custo elevado' },
  terrainLabel: {
    coastal: 'clima litorâneo',
    mountain: 'região serrana',
    metropolis: 'metrópole',
    sanctuary: 'ritmo sereno',
  },
  costTrait: {
    value: 'custo de vida acessível que amplia sua folga mensal',
    moderate: 'custo de vida equilibrado',
    premium: 'um custo de vida elevado que pede boa margem de renda ou reserva',
  },
  walkableTrait: 'ruas caminháveis no dia a dia',
  nomadTrait: 'boa estrutura para trabalho remoto',
  fallbackLifestyle: 'um ritmo urbano próprio que vale testar a pé antes de fechar contrato longo',
  openQuietHorizon: 'Horizonte sereno',
  nearestPrefix: 'Mais próxima',
  orbWord: 'orbe',
  watchPrefix: 'Fique atento(a):',
  quarterLabels: ['Meses 1–3', 'Meses 4–6', 'Meses 7–9', 'Meses 10–12'],
  quarterTitles: ['Explorar e observar', 'Comparar em temporada-teste', 'Criar raízes', 'Consolidar e expandir'],
};

function joinLocalizedList(items: string[], conj: string): string {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} ${conj} ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} ${conj} ${items[items.length - 1]}`;
}

function localizeMonthLabel(monthLabel: string, vocab: LocalizedVocab): string {
  const parts = monthLabel.trim().split(/\s+/);
  if (parts.length !== 2) return monthLabel;
  return `${vocab.months[parts[0]] ?? parts[0]} ${parts[1]}`;
}

function localizeTargetLabel(targetLabel: string, locale: 'es' | 'pt-BR', vocab: LocalizedVocab): string {
  const match = targetLabel.match(/^(Natal|Relocated)\s+(.+)$/i);
  if (!match) return targetLabel;
  const scope = match[1].toLowerCase() === 'relocated'
    ? (locale === 'es' ? 'relocalizado' : 'relocado')
    : 'natal';
  const rawBody = match[2].trim();
  const bodyMap: Record<string, string> = {
    Sun: vocab.planets.Sun,
    Moon: vocab.planets.Moon,
    Mercury: vocab.planets.Mercury,
    Venus: vocab.planets.Venus,
    Mars: vocab.planets.Mars,
    Jupiter: vocab.planets.Jupiter,
    Saturn: vocab.planets.Saturn,
    Uranus: vocab.planets.Uranus,
    Neptune: vocab.planets.Neptune,
    Pluto: vocab.planets.Pluto,
    Chiron: vocab.planets.Chiron,
    'North Node': vocab.planets.NorthNode,
    Ascendant: 'Ascendente',
    Midheaven: locale === 'es' ? 'Medio Cielo' : 'Meio do Céu',
    ASC: 'ASC',
    DSC: 'DSC',
    MC: 'MC',
    IC: 'IC',
  };
  const body = bodyMap[rawBody] ?? rawBody;
  return `${body} ${scope}`;
}

function formatLocalizedLineBadge(line: SafeLineRef | undefined, vocab: LocalizedVocab): string {
  if (!line) return vocab.openQuietHorizon;
  const label = `${vocab.planets[line.planet]} ${line.angle}`;
  return line.orbPercent > 0
    ? `${label} · ${line.distanceKm} km (${line.orbPercent}% ${vocab.orbWord})`
    : `${vocab.nearestPrefix} ${label} · ${line.distanceKm} km`;
}

function describeLocalizedLifestyle(city: SafeCityDossierInput, vocab: LocalizedVocab): string {
  const traits: string[] = [];
  if (city.costTier) traits.push(vocab.costTrait[city.costTier]);
  if (city.walkableSafe) traits.push(vocab.walkableTrait);
  if (city.nomadFriendly) traits.push(vocab.nomadTrait);
  if (traits.length === 0) return vocab.fallbackLifestyle;
  return joinLocalizedList(traits, vocab.conj);
}

function describeLocalizedTradeoff(city: SafeCityDossierInput, vocab: LocalizedVocab): string {
  const parts: string[] = [];
  if (city.costTier) parts.push(vocab.costLabel[city.costTier]);
  if (city.terrain) parts.push(vocab.terrainLabel[city.terrain]);
  if (city.leadLine) parts.push(`${vocab.planets[city.leadLine.planet]} ${city.leadLine.angle}`);
  return parts.length > 0 ? parts.join(', ') : `${city.overallScore}/100`;
}

function buildLocalizedScoutRitual(
  city: SafeCityDossierInput,
  planet: Planet,
  rankIndex: number,
  locale: 'es' | 'pt-BR',
  vocab: LocalizedVocab,
): string {
  const p = vocab.planets[planet];
  if (locale === 'es') {
    if (city.terrain === 'coastal') {
      return `Prueba costera de 72 horas: quédate cerca del agua en ${city.name}, trabaja una mañana común desde un café de barrio y camina al atardecer para notar cómo se siente ${p}.`;
    }
    if (city.terrain === 'mountain' || city.terrain === 'sanctuary') {
      return `Inmersión serena de 4 días: reserva un espacio tranquilo en ${city.name}, deja dos tardes sin agenda y observa con qué claridad baja el ruido mental.`;
    }
    if (rankIndex === 0) {
      return `Prueba base de 5 días: trabaja tres jornadas normales desde ${city.name}, queda con una persona local a tomar café y mide tu energía al terminar la tarde antes de planear 90 días.`;
    }
    if (rankIndex === 1) {
      return `Contraste de fin de semana: camina dos barrios distintos de ${city.name} temprano y al caer la tarde, comparando su pulso directamente con tu destino #01.`;
    }
    return `Escala de exploración de 7 días: combina una semana en ${city.name} con un proyecto concreto o reunión clave para medir qué puertas se abren con naturalidad.`;
  }

  if (city.terrain === 'coastal') {
    return `Teste litorâneo de 72 horas: hospede-se a pé da orla em ${city.name}, trabalhe uma manhã normal de um café de bairro e caminhe no fim da tarde para sentir o pulso de ${p}.`;
  }
  if (city.terrain === 'mountain' || city.terrain === 'sanctuary') {
    return `Imersão calma de 4 dias: reserve um espaço silencioso em ${city.name}, deixe duas tardes sem agenda e perceba com que clareza sua próxima decisão aparece.`;
  }
  if (rankIndex === 0) {
    return `Teste-base de 5 dias: trabalhe três dias úteis normais em ${city.name}, marque um café com alguém local e avalie sua disposição às 18h antes de pensar em 90 dias.`;
  }
  if (rankIndex === 1) {
    return `Contraste de fim de semana: caminhe por dois bairros diferentes em ${city.name} pela manhã e no fim do dia, comparando o ritmo diretamente com o destino #01.`;
  }
  return `Escala exploratória de 7 dias: combine uma semana em ${city.name} com uma entrega prática ou conversa profissional para medir o quanto as portas se abrem no dia a dia.`;
}

function buildLocalizedWarning(
  zone: SafeWarningCityInput,
  locale: 'es' | 'pt-BR',
  vocab: LocalizedVocab,
): AiWarningZone {
  const planetName = vocab.planets[zone.planet];
  const lineLabel = `${planetName} ${zone.angle}`;
  const angleLabel = vocab.angles[zone.angle];

  if (locale === 'es') {
    let whatFeelsHeavy = `${lineLabel} cruza a ${zone.distanceKm} km de ${zone.name}, elevando la exigencia de ${planetName} en tu ${angleLabel}. Aquí el avance suele pedir más paciencia antes de suavizarse.`;
    let boundaryRule = `Prueba ${zone.name} con una estancia amueblada acotada de 14 a 30 días antes de cualquier contrato anual y protege un día libre fijo a la semana.`;
    if (zone.planet === 'Saturn') {
      whatFeelsHeavy = `Con ${lineLabel} a ${zone.distanceKm} km, ${zone.name} sube el listón de disciplina y responsabilidad. El trabajo rinde, pero el ambiente pesa si llegas sin descanso.`;
      boundaryRule = `Usa ${zone.name} para etapas enfocadas con fecha de cierre clara y cultiva desde la primera semana un círculo cercano que te dé respiro.`;
    } else if (zone.planet === 'Pluto') {
      whatFeelsHeavy = `${lineLabel} (${zone.distanceKm} km) saca a la superficie dinámicas intensas con rapidez en ${zone.name}. Las políticas laborales o emocionales se sienten más agudas.`;
      boundaryRule = `Cuida que tu vivienda sea muy privada y deja acuerdos por escrito desde el inicio; visita ${zone.name} para reinvención deliberada, no para descanso ligero.`;
    } else if (zone.planet === 'Mars') {
      whatFeelsHeavy = `${lineLabel} (${zone.distanceKm} km) acelera el pulso en ${zone.name}, sumando iniciativa directa pero menor tolerancia al ruido o la burocracia lenta.`;
      boundaryRule = `Canaliza ${zone.name} en lanzamientos acotados de 4 a 8 semanas, elige calles residenciales tranquilas y deja pasar un día antes de decisiones en caliente.`;
    }
    return {
      cityName: zone.name,
      country: zone.country,
      lineLabel,
      distanceKm: zone.distanceKm,
      whatFeelsHeavy,
      boundaryRule,
    };
  }

  let whatFeelsHeavy = `${lineLabel} passa a ${zone.distanceKm} km de ${zone.name}, elevando a cobrança de ${planetName} no seu ${angleLabel}. O progresso costuma pedir mais paciência antes de aliviar.`;
  let boundaryRule = `Teste ${zone.name} em uma estadia mobiliada de 14 a 30 dias antes de qualquer contrato anual e proteja um dia inteiro de descanso por semana.`;
  if (zone.planet === 'Saturn') {
    whatFeelsHeavy = `Com ${lineLabel} a apenas ${zone.distanceKm} km, ${zone.name} eleva o nível de responsabilidade e resistência. O trabalho avança, mas o clima pesa se você chegar cansado.`;
    boundaryRule = `Use ${zone.name} para fases focadas com prazo definido e cultive amizades leves já na primeira semana.`;
  } else if (zone.planet === 'Pluto') {
    whatFeelsHeavy = `${lineLabel} (${zone.distanceKm} km) traz tensões ocultas à tona depressa em ${zone.name}. Dinâmicas de trabalho ou convivência podem parecer intensas se você busca leveza.`;
    boundaryRule = `Garanta moradia bem privada e acordos claros por escrito; visite ${zone.name} para viradas intencionais, não apenas para descansar.`;
  } else if (zone.planet === 'Mars') {
    whatFeelsHeavy = `${lineLabel} (${zone.distanceKm} km) acelera o ritmo em ${zone.name}, trazendo coragem imediata junto com menos paciência para barulho ou burocracia lenta.`;
    boundaryRule = `Direcione ${zone.name} para sprints objetivos de 4 a 8 semanas, priorize ruas residenciais calmas e respire um dia inteiro antes de decisões acaloradas.`;
  }
  return {
    cityName: zone.name,
    country: zone.country,
    lineLabel,
    distanceKm: zone.distanceKm,
    whatFeelsHeavy,
    boundaryRule,
  };
}

export function buildLocalizedDeterministicDossier(
  input: SanitizedAiDossierInput,
  locale: 'es' | 'pt-BR',
  nowIso: string,
): AiRelocationDossier {
  const vocab = locale === 'es' ? ES_VOCAB : PT_BR_VOCAB;
  const cities = input.topCities.slice(0, 3);
  const lead = cities[0];
  const second = cities[1];
  const third = cities[2];

  const leadPlanet = lead.leadLine?.planet ?? input.signature?.dominantPlanet ?? 'Jupiter';
  const leadAngle = lead.leadLine?.angle ?? input.signature?.dominantAngle ?? 'ASC';
  const openingPlanet = input.signature?.dominantPlanet ?? leadPlanet;
  const openingPull = vocab.openingPull[openingPlanet];
  const focusPhrase = vocab.focusLabel[input.focus];
  const cityNamesList = joinLocalizedList(
    cities.map((c) => c.name),
    vocab.conj,
  );
  const isSingle = cities.length === 1;

  const title =
    locale === 'es'
      ? cities.length >= 3
        ? `${lead.name}, ${second.name} y ${third.name}: tu dosier de tres horizontes`
        : cities.length === 2
          ? `${lead.name} y ${second.name}: tu dosier de dos horizontes`
          : `${lead.name}: tu dosier de astrocartografía`
      : cities.length >= 3
        ? `${lead.name}, ${second.name} e ${third.name}: seu dossiê de três horizontes`
        : cities.length === 2
          ? `${lead.name} e ${second.name}: seu dossiê de dois horizontes`
          : `${lead.name}: seu dossiê de astrocartografia`;

  const subtitle =
    locale === 'es'
      ? `Síntesis editorial cero PII enfocada en ${focusPhrase}, apoyada en ${vocab.planets[leadPlanet]} ${leadAngle} y decisiones prácticas.`
      : `Síntese editorial zero PII focada em ${focusPhrase}, guiada por ${vocab.planets[leadPlanet]} ${leadAngle} e escolhas práticas.`;

  const emotionalOpening =
    locale === 'es'
      ? input.signature
        ? `No necesitas esforzarte el doble en una ciudad que te frena un martes cualquiera. Tu carta natal destaca ${vocab.planets[input.signature.dominantPlanet]} ${input.signature.dominantAngle}, favoreciendo ${openingPull}. Entre 291 destinos del atlas, ${cityNamesList} ${isSingle ? 'destaca porque su geometría acompaña' : 'destacan porque su geometría acompaña'} la etapa que de verdad quieres vivir.`
        : `Algunas ciudades se sienten cuesta arriba desde el desayuno y otras acompañan tu paso con naturalidad. Al revisar tus líneas planetarias para ${focusPhrase}, ${cityNamesList} ${isSingle ? 'sobresale' : 'sobresalen'} favoreciendo ${openingPull}.`
      : input.signature
        ? `Você não precisa gastar o dobro de energia em uma cidade que trava uma terça-feira comum. Seu mapa astral destaca ${vocab.planets[input.signature.dominantPlanet]} ${input.signature.dominantAngle}, favorecendo ${openingPull}. Entre 291 destinos do atlas, ${cityNamesList} ${isSingle ? 'aparece na frente porque sua geometria acompanha' : 'aparecem na frente porque sua geometria acompanha'} a fase que você realmente quer viver.`
        : `Algumas cidades parecem subida íngreme desde o café da manhã, enquanto outras acompanham seu passo com naturalidade. Olhando suas linhas planetárias para ${focusPhrase}, ${cityNamesList} ${isSingle ? 'se destaca' : 'se destacam'} favorecendo ${openingPull}.`;

  const threeCityArc =
    locale === 'es'
      ? cities.length >= 3
        ? `${lead.name} (#01, ${lead.overallScore}/100; ${describeLocalizedTradeoff(lead, vocab)}) lidera como tu base principal. ${second.name} (#02, ${second.overallScore}/100; ${describeLocalizedTradeoff(second, vocab)}) ofrece un contraste claro de ritmo y presupuesto. ${third.name} (#03, ${third.overallScore}/100; ${describeLocalizedTradeoff(third, vocab)}) queda como respaldo flexible si cambian tus fechas o prioridades.`
        : `${lead.name} (#01, ${lead.overallScore}/100) encabeza tu mapa con apoyo angular limpio${second ? `, mientras que ${second.name} (#02, ${second.overallScore}/100) funciona como segunda alternativa sólida.` : '.'}`
      : cities.length >= 3
        ? `${lead.name} (#01, ${lead.overallScore}/100; ${describeLocalizedTradeoff(lead, vocab)}) lidera como sua âncora principal. ${second.name} (#02, ${second.overallScore}/100; ${describeLocalizedTradeoff(second, vocab)}) traz um contraste claro de ritmo e custo. ${third.name} (#03, ${third.overallScore}/100; ${describeLocalizedTradeoff(third, vocab)}) fica como alternativa estratégica caso o clima ou o prazo mudem.`
        : `${lead.name} (#01, ${lead.overallScore}/100) lidera seu mapa de relocação com apoio angular nítido${second ? `, enquanto ${second.name} (#02, ${second.overallScore}/100) funciona como segunda opção sólida.` : '.'}`;

  const cityChapters: AiCityChapter[] = cities.map((city, idx) => {
    const planet = city.leadLine?.planet ?? leadPlanet;
    const angle = city.leadLine?.angle ?? leadAngle;
    const tex = vocab.textures[planet];
    const lifestyleDesc = describeLocalizedLifestyle(city, vocab);

    const ascFlavor = city.relocatedAscSign
      ? locale === 'es'
        ? `Con Ascendente relocalizado en ${vocab.signs[city.relocatedAscSign]}, tu rutina en ${city.name} se inclina hacia ${vocab.signFlavor[city.relocatedAscSign]}.`
        : `Com Ascendente relocado em ${vocab.signs[city.relocatedAscSign]}, a rotina em ${city.name} puxa para ${vocab.signFlavor[city.relocatedAscSign]}.`
      : '';
    const mcFlavor = city.relocatedMcSign
      ? locale === 'es'
        ? `Tu Medio Cielo (MC) relocalizado en ${vocab.signs[city.relocatedMcSign]} proyecta ${vocab.signFlavor[city.relocatedMcSign]} ante colegas y clientes.`
        : `Seu Meio do Céu (MC) relocado em ${vocab.signs[city.relocatedMcSign]} projeta ${vocab.signFlavor[city.relocatedMcSign]} diante de colegas e clientes.`
      : '';
    const secondaryNote =
      city.secondaryLines.length > 0
        ? locale === 'es'
          ? ` El apoyo secundario de ${city.secondaryLines.map((l) => `${vocab.planets[l.planet]} ${l.angle} (${l.distanceKm} km)`).join(' y ')} suma matiz bajo la línea principal.`
          : ` O apoio secundário de ${city.secondaryLines.map((l) => `${vocab.planets[l.planet]} ${l.angle} (${l.distanceKm} km)`).join(' e ')} adiciona nuance à linha principal.`
        : '';
    const paranNote =
      city.paranCount > 0
        ? locale === 'es'
          ? ` Además, ${city.paranCount} ${city.paranCount === 1 ? 'cruce paran refuerza' : 'cruces paran refuerzan'} esta banda de latitud.`
          : ` Além disso, ${city.paranCount} ${city.paranCount === 1 ? 'cruzamento paran reforça' : 'cruzamentos paran reforçam'} essa faixa de latitude.`
        : '';

    const emotionalAtmosphere =
      locale === 'es'
        ? `${city.name} te recibe con ${tex.tone}. ${city.leadLine ? `Su trazo principal es ${vocab.planets[planet]} en ${vocab.angles[angle]} a ${city.leadLine.distanceKm} km.` : 'Su cielo despejado deja espacio para avanzar a tu propio ritmo.'} ${ascFlavor}${secondaryNote}${paranNote}`.trim()
        : `${city.name} acolhe você com ${tex.tone}. ${city.leadLine ? `O destaque principal é ${vocab.planets[planet]} no ${vocab.angles[angle]} a ${city.leadLine.distanceKm} km.` : 'Seu céu livre abre espaço para focar no seu ritmo próprio.'} ${ascFlavor}${secondaryNote}${paranNote}`.trim();

    const careerNarrative =
      locale === 'es'
        ? `Carrera (${city.scores.Career}/100): favorece ${tex.career}. ${mcFlavor || `En ${city.name} conviene elegir proyectos donde tu criterio quede visible.`}`
        : `Carreira (${city.scores.Career}/100): favorece ${tex.career}. ${mcFlavor || `Em ${city.name}, priorize projetos onde sua voz autoral fique visível.`}`;

    const loveNarrative =
      locale === 'es'
        ? `Amor y vínculos (${city.scores.Love}/100): el trato cotidiano impulsa ${tex.love}. ${city.walkableSafe ? `Sus calles caminables facilitan encuentros espontáneos fuera de pantallas.` : `Dedica tiempo a un círculo estable del barrio para cultivar cercanía real.`}`
        : `Amor e vínculos (${city.scores.Love}/100): as relações ganham ${tex.love}. ${city.walkableSafe ? `Ruas caminháveis em ${city.name} facilitam encontros leves fora das telas.` : `Invista em uma atividade fixa no bairro para criar vínculos duradouros.`}`;

    const wealthNarrative =
      locale === 'es'
        ? `Finanzas y ritmo (${city.scores.Wealth}/100): el flujo económico responde a ${tex.wealth}. En la práctica, ${city.name} combina este cielo con ${lifestyleDesc}.`
        : `Finanças e ritmo (${city.scores.Wealth}/100): o fluxo material responde a ${tex.wealth}. Na prática, ${city.name} combina esse céu com ${lifestyleDesc}.`;

    const watchOut = `${vocab.watchPrefix} ${tex.watch.charAt(0).toUpperCase()}${tex.watch.slice(1)}.`;

    return {
      rank: idx + 1,
      cityName: city.name,
      country: city.country,
      archetypeTitle: vocab.archetypes[idx] ?? `Horizonte #0${idx + 1}`,
      score: city.overallScore,
      leadLineLabel: formatLocalizedLineBadge(city.leadLine, vocab),
      emotionalAtmosphere,
      careerNarrative,
      loveNarrative,
      wealthNarrative,
      watchOut,
      firstStepRitual: buildLocalizedScoutRitual(city, planet, idx, locale, vocab),
    };
  });

  const warningZones = input.warningCities
    .slice(0, 2)
    .map((z) => buildLocalizedWarning(z, locale, vocab));

  const warningLinesBrief = {
    headline:
      warningZones.length > 0
        ? locale === 'es'
          ? `Líneas de cautela para dosificar el ritmo (${warningZones.map((z) => z.cityName).join(' y ')})`
          : `Linhas de cautela para dosar o ritmo (${warningZones.map((z) => z.cityName).join(' e ')})`
        : locale === 'es'
          ? 'Margen de cautela y prueba de horario natal'
          : 'Margem de cautela e checagem do horário natal',
    summary:
      warningZones.length > 0
        ? locale === 'es'
          ? 'Las zonas de cautela nunca están prohibidas: señalan corredores de Saturno, Plutón o Marte que conviene abordar con límites claros y estancias de prueba.'
          : 'Zonas de cautela não são lugares proibidos: indicam faixas de Saturno, Plutão ou Marte que pedem limites claros e estadias curtas de teste.'
        : locale === 'es'
          ? 'Incluso sin una línea tensa directa en tu selección, una estancia amueblada de 30 días protege tu energía y tu presupuesto.'
          : 'Mesmo sem uma linha tensa direta na sua lista curta, testar 30 dias em imóvel mobiliado protege seu orçamento e sua energia.',
    zones:
      warningZones.length > 0
        ? warningZones
        : [
            {
              cityName: lead.name,
              country: lead.country,
              lineLabel:
                locale === 'es'
                  ? 'Margen horario natal (±15 min)'
                  : 'Margem de horário natal (±15 min)',
              distanceKm: 0,
              whatFeelsHeavy:
                locale === 'es'
                  ? 'Un redondeo de 15 minutos en el acta de nacimiento desplaza el horizonte cerca de 330 a 400 km y puede acercar una ciudad límite a un ángulo más exigente.'
                  : 'Um arredondamento de 15 minutos na certidão desloca o horizonte cerca de 330 a 400 km e pode aproximar uma cidade de uma linha mais exigente.',
              boundaryRule:
                locale === 'es'
                  ? 'Revisa el control de estabilidad de ±15 minutos antes de firmar un contrato anual para confirmar que tu destino principal se mantiene firme.'
                  : 'Confira o ajuste de estabilidade de ±15 minutos antes de assinar um aluguel anual para confirmar que seu destino principal segue firme.',
            },
          ],
  };

  const monthRank = (label: string): number => {
    const yearMatch = label.match(/\b(20\d{2})\b/);
    const year = yearMatch ? Number(yearMatch[1]) : 2027;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const mIdx = months.findIndex((m) => label.includes(m));
    return year * 12 + (mIdx >= 0 ? mIdx : 6);
  };
  const sortedTransits = [...input.transitWindows].sort(
    (a, b) => monthRank(a.monthLabel) - monthRank(b.monthLabel),
  );
  const formatTransit = (win: (typeof sortedTransits)[number] | undefined, fallbackLabel: string) =>
    win
      ? `${localizeMonthLabel(win.monthLabel, vocab)} · ${vocab.planets[win.transitPlanet]} ${vocab.aspects[win.aspect]} ${localizeTargetLabel(win.targetLabel, locale, vocab)}`
      : fallbackLabel;

  const t0 = sortedTransits[0];
  const t1 = sortedTransits[1];
  const t2 = sortedTransits[2];
  const t3 = sortedTransits[3];

  const twelveMonthTimeline: AiTimingQuarter[] = [
    {
      quarterLabel: vocab.quarterLabels[0],
      windowTitle: vocab.quarterTitles[0],
      activeTransit: formatTransit(
        t0,
        locale === 'es' ? 'Trimestre inicial de exploración' : 'Trimestre inicial de reconhecimento',
      ),
      recommendedCity: t0?.cityName || lead.name,
      guidance:
        locale === 'es'
          ? `Mantén compromisos ligeros con una visita exploratoria de 5 a 10 días a ${t0?.cityName || lead.name}. Recorre barrios a pie y registra cómo te sientes al cuarto día.`
          : `Mantenha compromissos leves em uma viagem exploratória de 5 a 10 dias para ${t0?.cityName || lead.name}. Caminhe pelos bairros e observe sua energia após o quarto dia.`,
    },
    {
      quarterLabel: vocab.quarterLabels[1],
      windowTitle: vocab.quarterTitles[1],
      activeTransit: formatTransit(
        t1,
        locale === 'es' ? 'Contraste práctico de ritmo' : 'Comparação prática de ritmo',
      ),
      recommendedCity: t1?.cityName || second?.name || lead.name,
      guidance:
        locale === 'es'
          ? `Contrasta ${lead.name} frente a ${t1?.cityName || second?.name || lead.name} con una estancia amueblada de 30 días, midiendo foco laboral, cercanía social y gasto mensual.`
          : `Compare ${lead.name} com ${t1?.cityName || second?.name || lead.name} em uma temporada mobiliada de 30 dias, medindo foco no trabalho, convivência e custo mensal.`,
    },
    {
      quarterLabel: vocab.quarterLabels[2],
      windowTitle: vocab.quarterTitles[2],
      activeTransit: formatTransit(
        t2,
        locale === 'es' ? 'Ventana principal de asentamiento' : 'Janela principal de mudança',
      ),
      recommendedCity: t2?.cityName || lead.name,
      guidance:
        locale === 'es'
          ? `Pasa de explorar a instalarte en ${t2?.cityName || lead.name}, asegurando tu barrio favorito y alineando proyectos con tu ángulo más favorable.`
          : `Passe da fase de teste para se estabelecer em ${t2?.cityName || lead.name}, escolhendo o bairro certo e alinhando seus projetos ao ângulo principal.`,
    },
    {
      quarterLabel: vocab.quarterLabels[3],
      windowTitle: vocab.quarterTitles[3],
      activeTransit: formatTransit(
        t3,
        locale === 'es' ? 'Cierre y ajuste de segundo horizonte' : 'Consolidação e segundo horizonte',
      ),
      recommendedCity: t3?.cityName || third?.name || second?.name || lead.name,
      guidance:
        locale === 'es'
          ? `Revisa qué se abrió con naturalidad durante los últimos nueve meses y usa ${t3?.cityName || third?.name || second?.name || lead.name} como escapada de equilibrio.`
          : `Avalie o que fluiu melhor nos últimos nove meses e use ${t3?.cityName || third?.name || second?.name || lead.name} como contrapeso de temporada enquanto consolida ${lead.name}.`,
    },
  ];

  const monographBridgeTeaser: AiMonographBridgeTeaser =
    locale === 'es'
      ? {
          city4To20Hook: input.stabilitySummary
            ? `Tu Top 3 es solo la portada: 17 ciudades adicionales (#04–#20) revelan alternativas más tranquilas o accesibles y señalan ${input.stabilitySummary.sensitiveCount} destinos sensibles al minuto natal en el chequeo de ±15 minutos.`
            : 'Tu Top 3 es solo la portada: 17 ciudades adicionales (#04–#20) muestran alternativas más tranquilas o accesibles auditadas con chequeo horario de ±15 minutos.',
          timingCliffhanger: t1
            ? `Las ventanas de Q2–Q4 —empezando en ${localizeMonthLabel(t1.monthLabel, vocab)} con ${vocab.planets[t1.transitPlanet]} ${vocab.aspects[t1.aspect]} ${localizeTargetLabel(t1.targetLabel, locale, vocab)}— distinguen los meses ideales para explorar de los ideales para firmar contrato.`
            : 'Las ventanas de Q2–Q4 distinguen con claridad los meses pensados para una visita de 72 horas de los meses ideales para firmar un contrato de alquiler.',
        }
      : {
          city4To20Hook: input.stabilitySummary
            ? `Seu Top 3 é apenas a primeira página: mais 17 cidades ranqueadas (#04–#20) revelam opções mais calmas ou econômicas e sinalizam ${input.stabilitySummary.sensitiveCount} destinos sensíveis na checagem de ±15 minutos.`
            : 'Seu Top 3 é apenas a primeira página: mais 17 cidades ranqueadas (#04–#20) revelam opções mais calmas ou econômicas auditadas na janela de ±15 minutos.',
          timingCliffhanger: t1
            ? `As janelas de Q2–Q4 — começando em ${localizeMonthLabel(t1.monthLabel, vocab)} com ${vocab.planets[t1.transitPlanet]} ${vocab.aspects[t1.aspect]} ${localizeTargetLabel(t1.targetLabel, locale, vocab)} — separam os meses de viagem-teste dos meses certos para assinar contrato.`
            : 'As janelas de Q2–Q4 separam com clareza os meses ideais para um teste de 72 horas dos meses mais favoráveis para fechar um aluguel longo.',
        };

  const stabilityNote = input.stabilitySummary
    ? locale === 'es'
      ? ` En 291 ciudades, ${input.stabilitySummary.highCount} mantienen estabilidad alta bajo un ajuste de ±15 minutos (variación media de ${input.stabilitySummary.averageSpread} pts).`
      : ` Entre 291 cidades, ${input.stabilitySummary.highCount} mantêm alta estabilidade na verificação de ±15 minutos (variação média de ${input.stabilitySummary.averageSpread} pts).`
    : '';

  const closingNote =
    locale === 'es'
      ? `Tú decides cada vuelo, alquiler y conversación; el mapa solo señala dónde el viento acompaña tu paso.${stabilityNote} Solo para reflexión simbólica y exploración cultural; no constituye asesoramiento médico, legal, financiero ni predicción del futuro.`
      : `Você decide cada voo, contrato e conversa; o mapa apenas mostra onde o vento sopra a favor.${stabilityNote} Apenas para reflexão simbólica e autoconhecimento; não substitui aconselhamento médico, jurídico, financeiro nem faz previsões garantidas.`;

  return {
    mode: 'deterministic-editorial',
    locale,
    modelLabel: vocab.modelLabel,
    generatedAtIso: nowIso,
    focus: input.focus,
    title,
    subtitle,
    emotionalOpening,
    threeCityArc,
    cityChapters,
    warningLinesBrief,
    twelveMonthTimeline,
    monographBridgeTeaser,
    closingNote,
  };
}
