import type { AppRoute } from '../components/TopBar';
import { ANGLES, PLANETS } from '../engine/astrocartography';
import { CITY_GUIDE_ROUTES } from '../data/cityGuideRoutes';
import { SCENARIO_ROUTES } from '../data/scenarioRoutes';
import { ANGLE_ROUTES } from '../data/angleRoutes';

export function planetFilter(params: URLSearchParams) {
  const planet = PLANETS.find(value => value === params.get('planet'));
  if (!planet) return null;
  const raw = params.get('angle')?.toUpperCase();
  const code = raw === 'AC' ? 'ASC' : raw === 'DC' || raw === 'DS' ? 'DSC' : raw;
  const angle = ANGLES.find(value => value === code);
  return { planet, angles: angle ? [angle] : ANGLES };
}

// Keep the large SEO manifest out of the initial client bundle. A test checks parity.
export const TOOL_SLUG_SET: ReadonlySet<string> = new Set([
  'relocation-chart-calculator',
  'birthday-solar-return-map',
  'astrocartography-for-love',
  'couples-astrocartography',
  'best-places-to-live-astrology',
]);

export const APP_ROUTES: ReadonlySet<string> = new Set([
  '/', '/how-to-read-astrocartography-map', '/astrocartography-angles-explained', '/honeymoon-astrocartography', '/group-astrocartography-trip-planner', '/sample-report', '/compare-cities',
  '/compare-cities/lisbon-vs-tokyo', '/compare-cities/tokyo-vs-new-york', '/methodology',
  '/vs-astro-com', '/vs-astro-seek', '/help', '/for-digital-nomads',
  '/lines', '/lines/sun-line', '/lines/moon-line', '/lines/mercury-line',
  '/lines/venus-line', '/lines/mars-line', '/lines/jupiter-line', '/lines/saturn-line',
  '/lines/uranus-line', '/lines/neptune-line', '/lines/pluto-line', '/lines/chiron-line',
  '/lines/north-node-line', '/celebrities', '/celebrities/taylor-swift',
  '/celebrities/albert-einstein', '/celebrities/princess-diana', '/celebrities/frida-kahlo',
  ...CITY_GUIDE_ROUTES.map(guide => guide.path),
  ...SCENARIO_ROUTES.map(guide => guide.path),
  ...ANGLE_ROUTES.map(guide => guide.path),
  ...Array.from(TOOL_SLUG_SET, slug => `/${slug}`),
]);

/** A non-match belongs to the browser (static document, asset or real 404). */
export function parseRoute(href: string): AppRoute | null {
  if (!href.startsWith('/') || href.startsWith('//') || href.includes('#')) return null;
  const path = href.split('?', 1)[0];
  const normalized = path === '/' ? path : path.replace(/\/$/, '');
  return APP_ROUTES.has(normalized) ? normalized as AppRoute : null;
}
