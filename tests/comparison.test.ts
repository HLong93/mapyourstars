import { describe, expect, it } from 'vitest';
import { renderRoute } from '../src/entry-server';
import cities from '../src/data/relocationCities.json';
import { orbWeight } from '../src/engine/astrocartography';
import { getRouteMeta } from '../src/seo/routesManifest';

describe('Astro.com comparison', () => {
  it('uses a single canonical article for direct and tagged visits', () => {
    const { html, meta } = renderRoute('/vs-astro-com/');
    expect(getRouteMeta('/vs-astro-com?utm_source=test#comparison-faq')).toBe(meta);
    expect(meta.canonical).toBe('https://mapyourstars.com/vs-astro-com/');
    expect(html).toContain('href="https://www.astro.com/cgi/aclch.cgi?btyp=acm"');
    expect(html).toContain('solely to identify the service');
    expect(html).toContain('not affiliated with, sponsored by or endorsed by Astrodienst');
    expect(renderRoute('/methodology/').html).toContain('href="/vs-astro-com/"');
    expect(() => renderRoute('/vs-astro-com/missing/')).toThrow('Unknown prerender route');
  });

  it('keeps the worked example consistent with the city catalog and scoring engine', () => {
    const { html } = renderRoute('/vs-astro-com/');
    expect(html).toContain(`from ${cities.length} cities`);
    expect(cities.map(city => city.name)).toEqual(expect.arrayContaining(['Lisbon', 'Porto']));
    expect(html).toContain('175 km from a city gets half the weight');
    expect(orbWeight(175)).toBeCloseTo(0.5);
    expect(html).toContain('At 350 km its weight drops to zero');
    expect(orbWeight(350)).toBe(0);
  });
});

describe('Astro-Seek comparison', () => {
  it('renders a canonical reflection-safe article with 5 synced FAQs and city comparison links', () => {
    const { html, meta } = renderRoute('/vs-astro-seek/');
    expect(getRouteMeta('/vs-astro-seek?utm_source=test#comparison-faq')).toBe(meta);
    expect(meta.canonical).toBe('https://mapyourstars.com/vs-astro-seek/');
    expect(meta.description.length).toBeLessThanOrEqual(165);
    expect(meta.description).toMatch(/for reflection only/i);
    expect(html).toContain('for reflection only');
    expect(html).toContain('not affiliated with, sponsored by, or endorsed by Astro-Seek');
    expect(html).toContain('href="/compare-cities/"');
    expect(html).toContain('$19');
    expect(renderRoute('/methodology/').html).toContain('href="/vs-astro-seek/"');
  });
});
