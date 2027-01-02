import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderRoute, ROUTES_MANIFEST } from '../src/entry-server';
import { isAppLink, parseRoute } from '../src/lib/appRoutes';
import { suggestedHome, translatedHome } from '../src/seo/homeLocales';
import { getRouteMeta, SITE_ORIGIN } from '../src/seo/routesManifest';
import sitemap from '../public/sitemap.xml?raw';
import notFound from '../public/404.html?raw';

const homes = { en: '/', es: '/es/', de: '/de/', fr: '/fr/', ja: '/ja/', pt: '/pt/' };
const spaCount = 57;
const pages = spaCount + Object.keys(homes).length - 1;
const alternates = Object.entries({ ...homes, 'x-default': '/' }).map(([hreflang, path]) =>
  ({ hreflang, href: SITE_ORIGIN + path }));

describe('localized home documents', () => {
  it('publishes one reciprocal group in the head contract and checked-in sitemap', () => {
    const rows = sitemap.match(/<url>[\s\S]*?<\/url>/g) ?? [];
    expect(rows).toHaveLength(pages);
    expect(sitemap).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    expect(new Set(ROUTES_MANIFEST.map(route => route.canonical)).size).toBe(pages);
    for (const route of ROUTES_MANIFEST) {
      const row = rows.filter(xml => xml.includes(`<loc>${route.canonical}</loc>`));
      expect(row).toHaveLength(1);
      const expected = route.kind === 'home' ? alternates : [];
      expect(route.alternates ?? []).toEqual(expected);
      expect(row[0].match(/<xhtml:link\b/g) ?? []).toHaveLength(expected.length);
      for (const { hreflang, href } of expected) {
        expect(row[0]).toContain(`<xhtml:link rel="alternate" hreflang="${hreflang}" href="${href}"`);
      }
    }
  });

  it.each(Object.entries(homes))('%s is discoverable before JS, with its own canonical and body', (lang, path) => {
    const { meta, html } = renderRoute(path);
    expect(meta.canonical).toBe(SITE_ORIGIN + path);
    expect(meta.lang).toBe(lang);
    expect(meta.alternates).toEqual(alternates);
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    const nav = html.match(/<nav class="home-languages"[\s\S]*?<\/nav>/)?.[0] ?? '';
    for (const target of Object.values(homes)) expect(nav).toContain(`href="${target}"`);
    expect(nav).toContain(`href="${path}" aria-current="page"`);
    if (lang === 'en') return;
    expect(html).toContain('href="/?intent=fresh-start"');
    expect(html).toContain('href="/sample-report/#personal"');
    const disclosures: Record<string, string[]> = {
      es: ['$19 USD', 'reflexión personal'],
      de: ['$19 USD', 'Selbstreflexion'],
      fr: ['19 USD', 'sans abonnement', 'Sans inscription', 'navigateur', 'réflexion personnelle'],
      ja: ['19米ドル', '一括払い', 'ログイン不要', 'ブラウザ内', '娯楽'],
      pt: ['US$ 19', 'pagamento único', 'sem assinatura', 'Não é preciso criar uma conta', 'navegador', 'reflexão pessoal'],
    };
    for (const phrase of disclosures[lang]) expect(html).toContain(phrase);
    if (['fr', 'ja', 'pt'].includes(lang)) {
      for (const angle of ['MC', 'IC', 'ASC', 'DSC']) expect(html).toContain(`<h3>${angle}`);
    }
    const queries = [...html.matchAll(/href="[^"]*\?([^"]+)"/g)].map(match => match[1]);
    expect(queries).toEqual(['intent=fresh-start']);
    expect(notFound).toContain(`href="${path}"`);
    const [app, faq] = meta.jsonLd;
    expect(app).toMatchObject({ '@type': 'SoftwareApplication', url: meta.canonical, inLanguage: lang });
    expect(faq).toMatchObject({ '@type': 'FAQPage', inLanguage: lang });
    const visible = [...html.matchAll(/<summary><h3>(.*?)<\/h3><\/summary><p>(.*?)<\/p>/g)]
      .map(([, name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } }));
    expect(visible).toHaveLength(8);
    expect(faq.mainEntity).toEqual(visible);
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
  });
});

describe('native document vs interactive atlas navigation', () => {
  it('retains all 57 English SPA routes and atlas query targets', () => {
    const app = ROUTES_MANIFEST.filter(route => !translatedHome(route.path));
    expect(app).toHaveLength(spaCount);
    for (const route of app) {
      const path = new URL(route.canonical).pathname;
      expect(parseRoute(path)).toBe(route.path);
      expect(isAppLink(path)).toBe(true);
    }
    expect(parseRoute('//')).toBeUndefined();
    expect(parseRoute('/?intent=fresh-start')).toBe('/');
    expect(isAppLink('/?planet=Venus')).toBe(true);
  });

  it.each(['/terms/', '/privacy/', '/es/', '/de/', '/fr/', '/ja/', '/pt/', '/widgets/line-glossary/', '/embed/line-glossary/',
    '/sample-report/#personal', '//example.com/', '#angles-heading', '/lines/unknown/', '/es/nonexistent'])
    ('leaves %s to native navigation', href => expect(isAppLink(href)).toBe(false));

  it('rejects missing translations instead of falling back to the atlas', () => {
    for (const path of ['/es/nonexistent', '/de/missing/', '/fr/nonexistent', '/ja/nonexistent', '/pt/nonexistent', '/it/', '/es/lines/']) {
      expect(parseRoute(path)).toBeUndefined();
      expect(translatedHome(path)).toBeUndefined();
      expect(getRouteMeta(path)).toBeUndefined();
      expect(() => renderRoute(path)).toThrow('Unknown prerender route');
    }
    expect(notFound).toContain('content="noindex"');
    expect(notFound).not.toContain('id="root"');
    expect(fs.existsSync(path.resolve(process.cwd(), 'public/_redirects'))).toBe(false);
  });
});
