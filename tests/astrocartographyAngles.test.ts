import { describe, expect, it } from 'vitest';
import { renderRoute } from '../src/entry-server';
import { parseRoute as parseNavigationRoute } from '../src/lib/appRoute';
import { isAppLink, parseRoute } from '../src/lib/appRoutes';
import { getRouteMeta, ROUTES_MANIFEST } from '../src/seo/routesManifest';

const path = '/astrocartography-angles-explained';
const publicPath = `${path}/`;
const canonical = `https://mapyourstars.com${publicPath}`;

describe('Astrocartography angles guide', () => {
  it('resolves the directory URL and slashless route through both existing parsers', () => {
    for (const href of [path, publicPath, `${publicPath}?utm_source=guide`]) {
      expect(parseRoute(href)).toBe(path);
      expect(parseNavigationRoute(href)).toBe(path);
      expect(isAppLink(href)).toBe(true);
      expect(getRouteMeta(href)?.canonical).toBe(canonical);
    }
    expect(parseRoute(`${publicPath}unknown/`)).toBeUndefined();
    expect(parseNavigationRoute(`${publicPath}unknown/`)).toBeNull();
    expect(getRouteMeta(`${publicPath}unknown/`)).toBeUndefined();
  });

  it('uses a single canonical article in the prerender and sitemap manifest', () => {
    const { meta, html } = renderRoute(publicPath);
    expect(ROUTES_MANIFEST.filter(entry => entry.canonical === canonical)).toEqual([meta]);
    expect(meta).toMatchObject({ path, canonical, kind: 'astrocartography-angles', ogType: 'article' });
    expect(meta.title).toMatch(/astrocartography angles explained/i);
    expect(meta.description).toContain('Sun');
    expect(meta.jsonLd.filter(schema => schema['@type'] === 'Article')).toEqual([
      expect.objectContaining({ mainEntityOfPage: canonical, description: meta.description }),
    ]);
    expect(meta.jsonLd.filter(schema => schema['@type'] === 'BreadcrumbList')).toHaveLength(1);
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toMatch(/<h1\b[^>]*>[\s\S]*?astrocartography angles explained[\s\S]*?<\/h1>/i);
    expect(renderRoute(path).html).toBe(html);
  });

  it('renders the four map labels, Sun comparison and kilometre distances in the guide', () => {
    const { html } = renderRoute(publicPath);
    const body = html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    for (const label of ['ASC', 'DSC', 'MC', 'IC']) {
      expect(body).toMatch(new RegExp(`\\b${label}\\b`));
    }
    for (const name of ['Ascendant', 'Descendant', 'Midheaven', 'Imum Coeli']) {
      expect(body.toLowerCase()).toContain(name.toLowerCase());
    }
    expect(body).toMatch(/\bSun\b/i);
    expect(body.match(/\bSun\b/gi)?.length ?? 0).toBeGreaterThan(1);
    expect(body).toMatch(/\d+\s*km\b/i);
    expect(body).toMatch(/symbolic/i);
  });

  it('links the guide to four existing destinations and back from the lines directory', () => {
    const { html } = renderRoute(publicPath);
    const guide = html.split('class="editorial-page-wrap"')[1];
    const hrefs = [...guide.matchAll(/<a\b[^>]*\shref="(\/[^"#]*)"/g)].map(match => match[1]);
    for (const target of ['/lines/', '/', '/lines/sun-line/', '/best-places-to-live-astrology/']) {
      const href = hrefs.find(value => value.split('?')[0] === target);
      expect(href, `Missing guide link to ${target}`).toBeDefined();
      expect(parseNavigationRoute(href!)).toBe(getRouteMeta(target)?.path);
      expect(parseRoute(href!)).toBeTruthy();
      expect(getRouteMeta(target)?.canonical).toBe(`https://mapyourstars.com${target}`);
    }
    expect(renderRoute('/lines/').html).toContain(`href="${publicPath}"`);
  });
});
