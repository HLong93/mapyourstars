import { getRouteMeta } from './routesManifest';

export function updatePageMeta(route: string) {
  const meta = getRouteMeta(route);
  if (!meta) return;
  const head = document.head;
  document.title = meta.title;
  document.documentElement.lang = meta.lang ?? 'en';
  head.querySelectorAll('link[rel="alternate"][hreflang]').forEach(link => link.remove());
  for (const { hreflang, href } of meta.alternates ?? []) {
    const link = document.createElement('link');
    link.rel = 'alternate';
    link.hreflang = hreflang;
    link.href = href;
    head.appendChild(link);
  }
  head.querySelector('link[rel="canonical"]')?.setAttribute('href', meta.canonical);
  for (const [name, value] of Object.entries({
    description: meta.description,
    'og:title': meta.title,
    'og:description': meta.description,
    'og:type': meta.ogType,
    'og:url': meta.canonical,
    'twitter:title': meta.title,
    'twitter:description': meta.description,
  })) {
    const key = name.startsWith('og:') ? 'property' : 'name';
    head.querySelector(`meta[${key}="${name}"]`)?.setAttribute('content', value);
  }
  head.querySelectorAll('script[type="application/ld+json"]').forEach(el => el.remove());
  for (const data of meta.jsonLd) {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(data).replaceAll('<', '\\u003c');
    head.appendChild(script);
  }
}
