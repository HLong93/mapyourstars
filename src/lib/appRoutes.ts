import type { AppRoute } from '../components/TopBar';

// Keep this lookup light: loading all editorial schemas on the globe's first
// paint would defeat the dynamic import of updatePageMeta. The manifest test
// checks that every interactive route is accounted for.
export const TOOL_SLUG_SET = new Set([
  'relocation-chart-calculator', 'birthday-solar-return-map', 'astrocartography-for-love',
  'couples-astrocartography', 'best-places-to-live-astrology',
]);

const routes = new Set([
  '/', '/how-to-read-astrocartography-map', '/sample-report', '/methodology', '/lines', '/celebrities',
  ...Array.from(TOOL_SLUG_SET, slug => `/${slug}`),
  ...['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'chiron', 'north-node']
    .map(planet => `/lines/${planet}-line`),
  ...['taylor-swift', 'albert-einstein', 'princess-diana', 'frida-kahlo'].map(id => `/celebrities/${id}`),
]);

export function parseRoute(pathname: string): AppRoute | undefined {
  const path = pathname.split(/[?#]/, 1)[0];
  if (path.startsWith('//')) return undefined;
  const normalized = path === '/' ? path : path.replace(/\/$/, '');
  return routes.has(normalized) ? normalized as AppRoute : undefined;
}

export function isAppLink(href: string) {
  return !href.includes('#') && !!parseRoute(href);
}
