// Only these home documents are translations. Never infer a locale
// from a path prefix, a query parameter or the browser's preferred language.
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

export const TRANSLATIONS = HOMES.filter(home => home.lang !== 'en');

export function translatedHome(pathname: string) {
  return TRANSLATIONS.find(home => home.path === pathname || home.path === pathname + '/');
}

export function suggestedHome(current: HomeLanguage, language: string) {
  const preferred = language.split('-')[0].toLowerCase();
  return HOMES.find(home => home.lang === preferred && home.lang !== current);
}
