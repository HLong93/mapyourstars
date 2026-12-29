import { describe, expect, it } from 'vitest';
import { HELP_ARTICLES, NOMAD_FAQS } from '../src/data/readingFaqs';
import { searchHelp } from '../src/lib/helpSearch';
import { renderRoute } from '../src/entry-server';
import { SITE_ORIGIN, getRouteMeta } from '../src/seo/routesManifest';

describe('help search', () => {
  it('combines tokens with categories without guessing short angle codes', () => {
    expect(searchHelp('  ', 'All')).toHaveLength(10);
    expect(searchHelp('', 'Billing')).toHaveLength(2);
    expect(searchHelp('MC', 'Billing')).toEqual([]);
    expect(searchHelp('ic', 'Map lines').map(a => a.id)).toEqual(['ic']);
    expect(searchHelp('  BiRtH-time accuracy', 'Calculation').map(a => a.id)).toEqual(['birth-time']);
    expect(searchHelp('no-such-answer', 'All')).toEqual([]);
    expect(searchHelp('???', 'All')).toEqual([]);
  });

  it.each(['refnd', 'refunnd', 'refumd', 'refnud'])('handles one typo in %s', query => {
    expect(searchHelp(query, 'All').map(a => a.id)).toEqual(['refunds']);
  });
});

describe('public reading pages', () => {
  for (const [path, questions, count] of [
    ['/help/', HELP_ARTICLES, 10], ['/for-digital-nomads/', NOMAD_FAQS, 4],
  ] as const) {
    it(`prerenders ${path} with one heading and matching visible answers and schema`, () => {
      const { html, meta } = renderRoute(path);
      expect(meta.canonical).toBe(SITE_ORIGIN + path);
      expect(html.match(/<h1[ >]/g)).toHaveLength(1);
      expect(html.match(/<details[ >]/g)).toHaveLength(count);
      expect(meta.jsonLd.find(schema => schema['@type'] === 'FAQPage')?.mainEntity).toEqual(
        questions.map(({ question, answer }) => ({
          '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer },
        })),
      );
      for (const { question, answer } of questions) {
        expect(html).toContain(`<summary>${question}</summary>`);
        expect(html).toContain(`<p>${answer}</p>`);
      }
      expect(getRouteMeta(path + 'unknown/')).toBeUndefined();
      expect(() => renderRoute(path + 'unknown/')).toThrow('Unknown prerender route');
    });
  }

  it('provides one addressable target per article, plus a support channel', () => {
    const { html } = renderRoute('/help/');
    for (const { id } of HELP_ARTICLES) expect(html.split(`id="${id}"`)).toHaveLength(2);
    expect(html).toContain('href="mailto:hello@mapyourstars.com"');
  });

  it('compares four local workdays and links to the map without personal data', () => {
    const { html } = renderRoute('/for-digital-nomads/');
    for (const city of ['Lisbon', 'Chiang Mai', 'Tokyo', 'Mexico City']) {
      expect(html).toContain(`<h3>${city}</h3>`);
    }
    expect(html.match(/<li>/g)).toHaveLength(3);
    expect(html).toContain('href="/?intent=fresh-start"');
    expect(html).not.toMatch(/href="[^"?]*\?[^"#]*(?:date|time|birth)/i);
  });
});
