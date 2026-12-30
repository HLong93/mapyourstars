import type { AppRoute } from '../components/TopBar';
import { APP_ROUTES, TOOL_SLUG_SET } from './appRoute';

export { TOOL_SLUG_SET };

export function parseRoute(pathname: string): AppRoute | undefined {
  const path = pathname.split(/[?#]/, 1)[0];
  if (path.startsWith('//')) return undefined;
  const normalized = path === '/' ? path : path.replace(/\/$/, '');
  return APP_ROUTES.has(normalized) ? normalized as AppRoute : undefined;
}

export function isAppLink(href: string) {
  return !href.includes('#') && !!parseRoute(href);
}
