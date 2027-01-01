export type CityPairSlug = 'lisbon-vs-tokyo' | 'tokyo-vs-new-york';

export const CITY_PAIR_SLUGS: readonly CityPairSlug[] = [
  'lisbon-vs-tokyo',
  'tokyo-vs-new-york',
] as const;

const CITY_PAIR_SLUG_SET = new Set<string>(CITY_PAIR_SLUGS);

export function getCityPairSlug(slug: string | null | undefined): CityPairSlug | undefined {
  if (!slug || !CITY_PAIR_SLUG_SET.has(slug)) return undefined;
  return slug as CityPairSlug;
}

export function getCityPairSlugByPath(pathname: string): CityPairSlug | undefined {
  const normalized = pathname.split(/[?#]/, 1)[0].replace(/\/+$/, '');
  if (!normalized.startsWith('/compare-cities/')) return undefined;
  const slug = normalized.slice('/compare-cities/'.length);
  if (!slug || slug.includes('/')) return undefined;
  return getCityPairSlug(slug);
}

/**
 * Returns a clean "?pair={slug}" query string ONLY when the input search contains
 * a whitelisted city-pair slug.
 */
export function getWhitelistedPairQuery(search: string): string {
  if (!search) return '';
  try {
    const params = new URLSearchParams(search);
    const slug = getCityPairSlug(params.get('pair'));
    return slug ? `?pair=${slug}` : '';
  } catch {
    return '';
  }
}
