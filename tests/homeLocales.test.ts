import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderRoute, ROUTES_MANIFEST } from '../src/entry-server';
import { isAppLink, parseRoute } from '../src/lib/appRoutes';
import {
  LOCALIZED_SUBPAGES,
  LOCALIZED_SUBPAGE_CLUSTERS,
  htmlLangFor,
  isLocalizedDocument,
  ogLocaleFor,
  suggestedHome,
  translatedHome,
  translatedSubpage,
} from '../src/seo/homeLocales';
import { getRouteMeta, SITE_ORIGIN, socialMeta } from '../src/seo/routesManifest';
import sitemap from '../public/sitemap.xml?raw';
import notFound from '../public/404.html?raw';

const homes = { en: '/', es: '/es/', de: '/de/', fr: '/fr/', ja: '/ja/', pt: '/pt/' } as const;
const spaCount = 57;
const pages = spaCount + (Object.keys(homes).length - 1) + LOCALIZED_SUBPAGES.length; // 68
const homeAlternates = [
  { hreflang: 'en', href: SITE_ORIGIN + '/' },
  { hreflang: 'es', href: SITE_ORIGIN + '/es/' },
  { hreflang: 'de', href: SITE_ORIGIN + '/de/' },
  { hreflang: 'fr', href: SITE_ORIGIN + '/fr/' },
  { hreflang: 'ja', href: SITE_ORIGIN + '/ja/' },
  { hreflang: 'pt-BR', href: SITE_ORIGIN + '/pt/' },
  { hreflang: 'pt', href: SITE_ORIGIN + '/pt/' },
  { hreflang: 'x-default', href: SITE_ORIGIN + '/' },
];

const subpageClusterAlternates = Object.values(LOCALIZED_SUBPAGE_CLUSTERS).map((cluster) => {
  const alts = [
    { hreflang: 'en', href: SITE_ORIGIN + cluster.en },
    { hreflang: 'es', href: SITE_ORIGIN + cluster.es },
    { hreflang: 'pt-BR', href: SITE_ORIGIN + cluster.pt },
    { hreflang: 'pt', href: SITE_ORIGIN + cluster.pt },
    { hreflang: 'x-default', href: SITE_ORIGIN + cluster.en },
  ];
  return {
    paths: new Set<string>([cluster.en, cluster.es, cluster.pt]),
    alternates: alts,
  };
});

function expectedAlternatesFor(canonicalPathname: string) {
  if (Object.values(homes).includes(canonicalPathname as (typeof homes)[keyof typeof homes])) {
    return homeAlternates;
  }
  const cluster = subpageClusterAlternates.find((entry) => entry.paths.has(canonicalPathname));
  return cluster ? cluster.alternates : [];
}

describe('localized home documents & Wave 1 es/pt-BR commercial subpages', () => {
  it('publishes reciprocal hreflang groups in the head contract and checked-in sitemap without mismatched locales', () => {
    const rows = sitemap.match(/<url>[\s\S]*?<\/url>/g) ?? [];
    expect(rows).toHaveLength(pages);
    expect(sitemap).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    expect(new Set(ROUTES_MANIFEST.map(route => route.canonical)).size).toBe(pages);
    for (const route of ROUTES_MANIFEST) {
      const canonicalPathname = new URL(route.canonical).pathname;
      const row = rows.filter(xml => xml.includes(`<loc>${route.canonical}</loc>`));
      expect(row).toHaveLength(1);
      const expected = expectedAlternatesFor(canonicalPathname);
      expect(route.alternates ?? [], canonicalPathname).toEqual(expected);
      expect(row[0].match(/<xhtml:link\b/g) ?? []).toHaveLength(expected.length);
      for (const { hreflang, href } of expected) {
        expect(row[0]).toContain(`<xhtml:link rel="alternate" hreflang="${hreflang}" href="${href}"`);
      }
      // Verify og:locale is dynamically mapped (never hardcoded en_US on translated pages)
      const social = socialMeta(route);
      expect(social['og:locale'], canonicalPathname).toBe(ogLocaleFor(route.lang));
      if (route.lang === 'es') {
        expect(social['og:locale:alternate']).toBe('es_ES');
      } else {
        expect('og:locale:alternate' in social).toBe(false);
      }
    }
  });

  it.each(Object.entries(homes))('%s is discoverable before JS, with its own canonical, og:locale, htmlLang and body', (lang, routePath) => {
    const { meta, html } = renderRoute(routePath);
    const typedLang = lang as keyof typeof homes;
    const expectedHtmlLang = htmlLangFor(typedLang);
    expect(meta.canonical).toBe(SITE_ORIGIN + routePath);
    expect(meta.lang).toBe(lang);
    expect(meta.htmlLang).toBe(expectedHtmlLang);
    expect(socialMeta(meta)['og:locale']).toBe(ogLocaleFor(typedLang));
    expect(meta.alternates).toEqual(homeAlternates);
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    const nav = html.match(/<nav class="home-languages"[\s\S]*?<\/nav>/)?.[0] ?? '';
    for (const target of Object.values(homes)) expect(nav).toContain(`href="${target}"`);
    expect(nav).toContain(`href="${routePath}" aria-current="page"`);
    if (lang === 'en') return;
    expect(html).toContain('href="/?intent=fresh-start"');
    expect(html).toContain('href="/sample-report/#personal"');
    const disclosures: Record<string, string[]> = {
      es: ['US$19', 'sin suscripción', 'reflexión simbólica', '/es/donde-vivir-astrologia/', '/es/astrocartografia-amor/', '/es/comparar-ciudades/'],
      de: ['$19 USD', 'Selbstreflexion'],
      fr: ['19 USD', 'sans abonnement', 'Sans inscription', 'navigateur', 'réflexion personnelle'],
      ja: ['19米ドル', '一括払い', 'ログイン不要', 'ブラウザ内', '娯楽'],
      pt: ['US$ 19', 'pagamento único', 'sem assinatura', 'Sem cadastro', 'navegador', 'reflexão simbólica', '/pt/melhores-cidades-astrologia/', '/pt/astrocartografia-amor/', '/pt/comparar-cidades/'],
    };
    for (const phrase of disclosures[lang]) expect(html).toContain(phrase);
    if (lang === 'es') {
      expect(html).not.toMatch(/están en inglés/i);
      expect(html).not.toMatch(/\b(?:vosotros|comparad|hablad|recorred|elegid|conectad|vais)\b/i);
    }
    if (lang === 'pt') {
      expect(html).not.toMatch(/estão em inglês/i);
      expect(html).not.toMatch(/\bo seu mapa\b/i);
      expect(html).not.toContain('Passar uma semana no Porto');
      expect(html).toContain('lang="pt-BR"');
    }
    if (['es', 'fr', 'ja', 'pt'].includes(lang)) {
      for (const angle of ['MC', 'IC', 'ASC', 'DSC']) expect(html).toContain(`<h3>${angle}`);
    }
    const queries = [...html.matchAll(/href="[^"]*\?([^"]+)"/g)].map(match => match[1]);
    expect(queries).toEqual(['intent=fresh-start']);
    expect(notFound).toContain(`href="${routePath}"`);
    const [app, faq] = meta.jsonLd;
    expect(app).toMatchObject({ '@type': 'SoftwareApplication', url: meta.canonical, inLanguage: expectedHtmlLang });
    expect(faq).toMatchObject({ '@type': 'FAQPage', inLanguage: expectedHtmlLang });
    const visible = [...html.matchAll(/<summary><h3>(.*?)<\/h3><\/summary><p>(.*?)<\/p>/g)]
      .map(([, name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } }));
    expect(visible).toHaveLength(8);
    expect(faq.mainEntity).toEqual(visible);
  });

  it.each(LOCALIZED_SUBPAGES)('renders Wave 1 commercial subpage $path with native copy, interactive workbench, reciprocal hreflang, and zero English dissuasion', (subpage) => {
    const { meta, html } = renderRoute(subpage.path);
    expect(meta.canonical).toBe(SITE_ORIGIN + subpage.path);
    expect(meta.lang).toBe(subpage.lang);
    expect(meta.htmlLang).toBe(subpage.htmlLang);
    expect(socialMeta(meta)['og:locale']).toBe(subpage.lang === 'es' ? 'es_419' : 'pt_BR');
    expect(meta.alternates).toEqual(expectedAlternatesFor(subpage.path));
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toContain(`lang="${subpage.htmlLang}"`);
    expect(html).toContain('id="calculadora"');
    expect(html).toContain('href="/sample-report/#personal"');

    // Language switcher links directly to cluster peers (en / es / pt-BR)
    const nav = html.match(/<nav class="home-languages"[\s\S]*?<\/nav>/)?.[0] ?? '';
    expect(nav).toContain(`href="${subpage.clusterPaths.en}"`);
    expect(nav).toContain(`href="${subpage.clusterPaths.es}"`);
    expect(nav).toContain(`href="${subpage.clusterPaths.pt}"`);
    expect(nav).toContain(`href="${subpage.path}" aria-current="page"`);

    if (subpage.lang === 'es') {
      expect(html).toContain('US$19');
      expect(html).toContain('Solo para reflexión simbólica y exploración cultural; no constituye asesoramiento médico, legal, financiero ni predicción del futuro.');
      expect(html).not.toMatch(/están en inglés/i);
      expect(html).not.toMatch(/\b(?:vosotros|comparad|hablad|recorred|elegid|conectad|vais)\b/i);
    } else {
      expect(html).toContain('US$ 19');
      expect(html).toContain('Apenas para reflexão simbólica e autoconhecimento; não substitui aconselhamento médico, jurídico, financeiro nem faz previsões garantidas.');
      expect(html).not.toMatch(/estão em inglês/i);
      expect(html).not.toMatch(/\bo seu mapa\b/i);
    }

    // BreadcrumbList + SoftwareApplication + FAQPage JSON-LD
    expect(meta.jsonLd).toHaveLength(3);
    const [crumb, app, faq] = meta.jsonLd;
    expect(crumb).toMatchObject({ '@type': 'BreadcrumbList' });
    expect(app).toMatchObject({ '@type': 'SoftwareApplication', url: meta.canonical, inLanguage: subpage.htmlLang });
    expect(faq).toMatchObject({ '@type': 'FAQPage', inLanguage: subpage.htmlLang });
    const visibleFaqs = [...html.matchAll(/<summary><h3>(.*?)<\/h3><\/summary><p>(.*?)<\/p>/g)]
      .map(([, name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } }));
    expect(visibleFaqs).toHaveLength(5);
    expect(faq.mainEntity).toEqual(visibleFaqs);
  });

  it('suggests only a supported alternative and never treats a regional tag as a URL', () => {
    expect(suggestedHome('en', 'es-MX')?.path).toBe('/es/');
    expect(suggestedHome('es', 'de-AT')?.path).toBe('/de/');
    expect(suggestedHome('de', 'de-DE')).toBeUndefined();
    expect(suggestedHome('en', 'fr-CA')?.path).toBe('/fr/');
    expect(suggestedHome('pt', 'ja-JP')?.path).toBe('/ja/');
    expect(suggestedHome('ja', 'pt-BR')?.path).toBe('/pt/');
    expect(suggestedHome('pt', 'pt-PT')).toBeUndefined();
    expect(suggestedHome('en', 'it-IT')).toBeUndefined();
    expect(translatedHome('/de-DE/')).toBeUndefined();
    expect(translatedSubpage('/es/donde-vivir-astrologia/')?.id).toBe('es-best-places');
    expect(translatedSubpage('/pt/comparar-cidades')?.id).toBe('pt-compare');
    expect(translatedSubpage('/es/nonexistent/')).toBeUndefined();
  });
});

describe('native document vs interactive atlas navigation', () => {
  it('retains all 57 English SPA routes and atlas query targets', () => {
    const app = ROUTES_MANIFEST.filter(route => !isLocalizedDocument(route.path));
    expect(app).toHaveLength(spaCount);
    for (const route of app) {
      const routePathname = new URL(route.canonical).pathname;
      expect(parseRoute(routePathname)).toBe(route.path);
      expect(isAppLink(routePathname)).toBe(true);
    }
    expect(parseRoute('//')).toBeUndefined();
    expect(parseRoute('/?intent=fresh-start')).toBe('/');
    expect(isAppLink('/?planet=Venus')).toBe(true);
  });

  it.each([
    '/terms/', '/privacy/', '/es/', '/de/', '/fr/', '/ja/', '/pt/',
    '/es/donde-vivir-astrologia/', '/pt/melhores-cidades-astrologia/',
    '/es/astrocartografia-amor/', '/pt/astrocartografia-amor/',
    '/es/comparar-ciudades/', '/pt/comparar-cidades/',
    '/widgets/line-glossary/', '/embed/line-glossary/',
    '/sample-report/#personal', '//example.com/', '#angles-heading', '/lines/unknown/', '/es/nonexistent',
  ])('leaves %s to native navigation', href => expect(isAppLink(href)).toBe(false));

  it('rejects missing translations instead of falling back to the atlas', () => {
    for (const routePath of ['/es/nonexistent', '/de/missing/', '/fr/nonexistent', '/ja/nonexistent', '/pt/nonexistent', '/it/', '/es/lines/']) {
      expect(parseRoute(routePath)).toBeUndefined();
      expect(isLocalizedDocument(routePath)).toBe(false);
      expect(getRouteMeta(routePath)).toBeUndefined();
      expect(() => renderRoute(routePath)).toThrow('Unknown prerender route');
    }
    expect(notFound).toContain('content="noindex"');
    expect(notFound).not.toContain('id="root"');
    expect(fs.existsSync(path.resolve(process.cwd(), 'public/_redirects'))).toBe(false);
  });
});
