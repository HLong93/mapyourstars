// Only these explicitly registered documents are translations. Never infer a locale
// from an arbitrary path prefix, a query parameter, or the browser's preferred language.
export const HOMES = [
  { lang: 'en', path: '/', label: 'English' },
  { lang: 'es', path: '/es/', label: 'Español' },
  { lang: 'de', path: '/de/', label: 'Deutsch' },
  { lang: 'fr', path: '/fr/', label: 'Français' },
  { lang: 'ja', path: '/ja/', label: '日本語' },
  { lang: 'pt', path: '/pt/', label: 'Português' },
] as const;

export type HomeLanguage = (typeof HOMES)[number]['lang'];
export type Translation = Exclude<HomeLanguage, 'en'>;
export type Wave1Locale = 'es' | 'pt';
export type LocalizedSubpageKind = 'best-places' | 'love' | 'compare';

export interface LocalizedSubpageEntry {
  readonly id: `${Wave1Locale}-${LocalizedSubpageKind}`;
  readonly lang: Wave1Locale;
  readonly htmlLang: 'es' | 'pt-BR';
  readonly kind: LocalizedSubpageKind;
  readonly path:
    | '/es/donde-vivir-astrologia/'
    | '/pt/melhores-cidades-astrologia/'
    | '/es/astrocartografia-amor/'
    | '/pt/astrocartografia-amor/'
    | '/es/comparar-ciudades/'
    | '/pt/comparar-cidades/';
  readonly englishPath:
    | '/best-places-to-live-astrology/'
    | '/astrocartography-for-love/'
    | '/compare-cities/';
  readonly clusterPaths: {
    readonly en: string;
    readonly es: string;
    readonly pt: string;
  };
}

export const LOCALIZED_SUBPAGE_CLUSTERS = {
  'best-places': {
    en: '/best-places-to-live-astrology/',
    es: '/es/donde-vivir-astrologia/',
    pt: '/pt/melhores-cidades-astrologia/',
  },
  love: {
    en: '/astrocartography-for-love/',
    es: '/es/astrocartografia-amor/',
    pt: '/pt/astrocartografia-amor/',
  },
  compare: {
    en: '/compare-cities/',
    es: '/es/comparar-ciudades/',
    pt: '/pt/comparar-cidades/',
  },
} as const;

export const LOCALIZED_SUBPAGES: readonly LocalizedSubpageEntry[] = [
  {
    id: 'es-best-places',
    lang: 'es',
    htmlLang: 'es',
    kind: 'best-places',
    path: '/es/donde-vivir-astrologia/',
    englishPath: '/best-places-to-live-astrology/',
    clusterPaths: LOCALIZED_SUBPAGE_CLUSTERS['best-places'],
  },
  {
    id: 'pt-best-places',
    lang: 'pt',
    htmlLang: 'pt-BR',
    kind: 'best-places',
    path: '/pt/melhores-cidades-astrologia/',
    englishPath: '/best-places-to-live-astrology/',
    clusterPaths: LOCALIZED_SUBPAGE_CLUSTERS['best-places'],
  },
  {
    id: 'es-love',
    lang: 'es',
    htmlLang: 'es',
    kind: 'love',
    path: '/es/astrocartografia-amor/',
    englishPath: '/astrocartography-for-love/',
    clusterPaths: LOCALIZED_SUBPAGE_CLUSTERS.love,
  },
  {
    id: 'pt-love',
    lang: 'pt',
    htmlLang: 'pt-BR',
    kind: 'love',
    path: '/pt/astrocartografia-amor/',
    englishPath: '/astrocartography-for-love/',
    clusterPaths: LOCALIZED_SUBPAGE_CLUSTERS.love,
  },
  {
    id: 'es-compare',
    lang: 'es',
    htmlLang: 'es',
    kind: 'compare',
    path: '/es/comparar-ciudades/',
    englishPath: '/compare-cities/',
    clusterPaths: LOCALIZED_SUBPAGE_CLUSTERS.compare,
  },
  {
    id: 'pt-compare',
    lang: 'pt',
    htmlLang: 'pt-BR',
    kind: 'compare',
    path: '/pt/comparar-cidades/',
    englishPath: '/compare-cities/',
    clusterPaths: LOCALIZED_SUBPAGE_CLUSTERS.compare,
  },
] as const;

export const TRANSLATIONS = HOMES.filter(home => home.lang !== 'en');

const HTML_LANG_MAP: Record<HomeLanguage, string> = {
  en: 'en',
  es: 'es',
  de: 'de',
  fr: 'fr',
  ja: 'ja',
  pt: 'pt-BR',
};

const OG_LOCALE_MAP: Record<HomeLanguage, string> = {
  en: 'en_US',
  es: 'es_419',
  de: 'de_DE',
  fr: 'fr_FR',
  ja: 'ja_JP',
  pt: 'pt_BR',
};

export function htmlLangFor(lang?: HomeLanguage): string {
  return lang ? HTML_LANG_MAP[lang] : 'en';
}

export function ogLocaleFor(lang?: HomeLanguage): string {
  return lang ? OG_LOCALE_MAP[lang] : 'en_US';
}

export function ogLocaleAlternateFor(lang?: HomeLanguage): string | undefined {
  return lang === 'es' ? 'es_ES' : undefined;
}

export function translatedHome(pathname: string) {
  return TRANSLATIONS.find(home => home.path === pathname || home.path === pathname + '/');
}

export function translatedSubpage(pathname: string) {
  return LOCALIZED_SUBPAGES.find(page => page.path === pathname || page.path === pathname + '/');
}

export function isLocalizedDocument(pathname: string): boolean {
  return Boolean(translatedHome(pathname) || translatedSubpage(pathname));
}

export function suggestedHome(current: HomeLanguage, language: string) {
  const preferred = language.split('-')[0].toLowerCase();
  return HOMES.find(home => home.lang === preferred && home.lang !== current);
}
