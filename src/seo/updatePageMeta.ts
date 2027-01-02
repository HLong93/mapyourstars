import { htmlLangFor } from './homeLocales';
import { getRouteMeta, socialMeta } from './routesManifest';

export function updatePageMeta(route: string) {
  const meta = getRouteMeta(route);
  if (!meta) return;
  const head = document.head;
  document.title = meta.title;
  document.documentElement.lang = meta.htmlLang ?? htmlLangFor(meta.lang);
  head.querySelectorAll('link[rel="alternate"][hreflang]').forEach(link => link.remove());
  for (const { hreflang, href } of meta.alternates ?? []) {
    const link = document.createElement('link');
    link.rel = 'alternate';
    link.hreflang = hreflang;
    link.href = href;
    head.appendChild(link);
  }
  head.querySelector('link[rel="canonical"]')?.setAttribute('href', meta.canonical);
  const social = socialMeta(meta);
  if (!('og:locale:alternate' in social)) {
    head.querySelectorAll('meta[property="og:locale:alternate"]').forEach(el => el.remove());
  }
  for (const [name, value] of Object.entries({
    description: meta.description,
    ...social,
  })) {
    const key = name.startsWith('og:') ? 'property' : 'name';
    let el = head.querySelector(`meta[${key}="${name}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(key, name);
      head.appendChild(el);
    }
    el.setAttribute('content', value);
  }
  head.querySelectorAll('script[type="application/ld+json"]').forEach(el => el.remove());
  for (const data of meta.jsonLd) {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(data).replaceAll('<', '\\u003c');
    head.appendChild(script);
  }
}
