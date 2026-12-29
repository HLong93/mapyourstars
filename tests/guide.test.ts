import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { getRouteMeta } from '../src/seo/routesManifest';
import { HowToReadPage } from '../src/pages/HowToReadPage';

describe('Pages article URLs and angle example', () => {
  it('publishes the URL served after the directory redirect', () => {
    for (const path of ['/lines/saturn-line', '/how-to-read-astrocartography-map']) {
      const meta = getRouteMeta(path)!;
      expect(meta.canonical).toBe('https://mapyourstars.com' + path + '/');
      expect(meta.jsonLd.find(x => x['@type'] === 'Article')?.mainEntityOfPage).toBe(meta.canonical);
    }
  });

  it('includes a single concrete Venus comparison and a real map link in the static guide', () => {
    const html = renderToStaticMarkup(createElement(HowToReadPage));
    const angles = html.split('aria-labelledby="angles-heading"')[1].split('</section>')[0];
    for (const angle of ['ASC', 'DSC', 'MC', 'IC']) {
      expect(angles.split('Venus ' + angle)).toHaveLength(2);
    }
    expect(angles).toContain('href="/"');
    expect(angles).toContain('symbolic');
  });
});
