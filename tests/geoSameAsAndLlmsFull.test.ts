import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import robotsParser from 'robots-parser';
import { describe, expect, it } from 'vitest';
import { getRouteMeta } from '../src/seo/routesManifest';

const FOUNDER_SAME_AS = [
  'https://www.youtube.com/@jamiehubuilds',
  'https://bsky.app/profile/jamiehubuilds.bsky.social',
  'https://x.com/jamiehubuilds',
  'https://dev.to/jamiehubuilds',
  'https://www.pinterest.com/jamiehubuilds/',
  'https://github.com/HLong93',
];

const ORG_SAME_AS = [
  ...FOUNDER_SAME_AS,
  'https://hlongstudio.hashnode.dev/',
];

const BANNED_COMPLIANCE_TERMS = [
  'Paddle',
  'Lemon Squeezy',
  'AstroClick',
  'ASTRO*CARTO*GRAPHY',
  'Swiss Ephemeris',
  'psychic',
  'fortune-telling',
];

function extractJsonLdScripts(html: string): Array<Record<string, unknown>> {
  const matches = [...html.matchAll(/<script\s+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  return matches.map((m) => JSON.parse(m[1]) as Record<string, unknown>);
}

function assertValidOrganization(org: Record<string, unknown> | undefined) {
  expect(org).toBeDefined();
  expect(org?.['@context']).toBe('https://schema.org');
  expect(org?.['@type']).toBe('Organization');
  expect(org?.['@id']).toBe('https://mapyourstars.com/#organization');
  expect(org?.name).toBe('MapYourStars');
  expect(org?.url).toBe('https://mapyourstars.com/');
  expect(String(org?.description ?? '')).toMatch(/for reflection only/i);
  expect(org?.sameAs).toEqual(ORG_SAME_AS);

  const founder = org?.founder as Record<string, unknown> | undefined;
  expect(founder?.['@type']).toBe('Person');
  expect(founder?.['@id']).toBe('https://mapyourstars.com/#founder');
  expect(founder?.name).toBe('Jamie Hu');
  expect(founder?.alternateName).toBe('@jamiehubuilds');
  expect(founder?.sameAs).toEqual(FOUNDER_SAME_AS);

  const parentOrg = org?.parentOrganization as Record<string, unknown> | undefined;
  expect(parentOrg?.['@type']).toBe('Organization');
  expect(parentOrg?.name).toBe('HLong Studio');
  expect(parentOrg?.alternateName).toBe('@jamiehubuilds');
  expect(parentOrg?.sameAs).toEqual(ORG_SAME_AS);

  const serialized = JSON.stringify(org);
  expect(serialized).not.toMatch(/hlongwebstudio/i);
  expect(serialized).not.toMatch(/AggregateRating|reviewRating|"Rating"/i);
}

describe('MapYourStars GEO sameAs entity graph', () => {
  it('exposes WebApplication, WebSite, and Organization with sameAs + founder on HOME_ROUTE', () => {
    const home = getRouteMeta('/');
    expect(home).toBeDefined();
    const schemas = home!.jsonLd;

    const types = schemas.map((s) => s['@type']);
    expect(types).toContain('WebApplication');
    expect(types).toContain('WebSite');
    expect(types).toContain('Organization');
    for (const s of schemas) {
      expect(s['@context']).toBe('https://schema.org');
      expect(typeof s['@type']).toBe('string');
      expect(JSON.stringify(s)).not.toMatch(/AggregateRating|reviewRating|"Rating"/i);
    }

    const org = schemas.find((s) => s['@type'] === 'Organization');
    assertValidOrganization(org);
  });

  it('keeps matching Organization + Person sameAs JSON-LD in index.html fallback', () => {
    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
    const schemas = extractJsonLdScripts(html);
    expect(schemas.map((s) => s['@type'])).toEqual(['WebApplication', 'Organization']);
    const org = schemas.find((s) => s['@type'] === 'Organization');
    assertValidOrganization(org);
  });

  it('keeps city-pair routes strictly on BreadcrumbList + WebPage with zero Offer/Rating', () => {
    for (const path of ['/compare-cities/lisbon-vs-tokyo/', '/compare-cities/tokyo-vs-new-york/']) {
      const meta = getRouteMeta(path);
      expect(meta).toBeDefined();
      const types = meta!.jsonLd.map((s) => s['@type']).sort();
      expect(types).toEqual(['BreadcrumbList', 'WebPage']);
      const serialized = JSON.stringify(meta!.jsonLd);
      expect(serialized).not.toMatch(/"Offer"|"offers"|"Product"|"AggregateRating"|"Rating"/i);
    }
  });
});

describe('MapYourStars llms-full.txt & pricing.md', () => {
  it('publishes a compliant, up-to-date public/llms-full.txt', () => {
    const content = readFileSync(resolve(process.cwd(), 'public/llms-full.txt'), 'utf8');
    expect(Buffer.byteLength(content, 'utf8')).toBeGreaterThanOrEqual(400);

    for (const required of [
      '/vs-astro-seek/',
      '/honeymoon-astrocartography/',
      '/group-astrocartography-trip-planner/',
      '/pricing.md',
      '@jamiehubuilds',
      ...ORG_SAME_AS,
      '$19',
      '$26',
      '$29',
      '$36',
      '$49',
      '$56',
      '$7',
    ]) {
      expect(content).toContain(required);
    }

    expect(content).toMatch(/reflection only|personal reflection/i);
    expect(content).not.toMatch(/hlongwebstudio/i);
    expect(content).not.toMatch(/\b5\s+sites?\b/i);
    for (const term of BANNED_COMPLIANCE_TERMS) {
      expect(content.toLowerCase()).not.toContain(term.toLowerCase());
    }
  });

  it('publishes public/pricing.md matching billing/catalog.mjs SKUs and compliance rules', () => {
    const content = readFileSync(resolve(process.cwd(), 'public/pricing.md'), 'utf8');
    const catalogSrc = readFileSync(resolve(process.cwd(), 'billing/catalog.mjs'), 'utf8');
    const pricesMatch = catalogSrc.match(/prices\s*=\s*(\{[^}]+\})/);
    expect(pricesMatch).not.toBeNull();
    const prices = JSON.parse(pricesMatch![1]) as Record<string, number>;
    expect(content).toMatch(/for personal reflection only/i);
    expect(content).toContain('+$7');
    for (const cents of Object.values(prices)) {
      const dollars = `$${cents / 100}`;
      expect(content).toContain(dollars);
    }
    expect(content).not.toMatch(/hlongwebstudio/i);
    expect(content).not.toMatch(/\b5\s+sites?\b/i);
    for (const term of BANNED_COMPLIANCE_TERMS) {
      expect(content.toLowerCase()).not.toContain(term.toLowerCase());
    }
  });

  it('allows AI search crawlers to fetch /llms-full.txt and /pricing.md in public/robots.txt', () => {
    const robotsTxt = readFileSync(resolve(process.cwd(), 'public/robots.txt'), 'utf8');
    const robots = robotsParser('https://mapyourstars.com/robots.txt', robotsTxt);
    for (const bot of [
      'OAI-SearchBot',
      'PerplexityBot',
      'GPTBot',
      'ClaudeBot',
      'Applebot-Extended',
      'Google-Extended',
    ]) {
      expect(robots.isAllowed('https://mapyourstars.com/llms-full.txt', bot)).toBe(true);
      expect(robots.isAllowed('https://mapyourstars.com/pricing.md', bot)).toBe(true);
    }
  });
});
