import { describe, expect, it } from 'vitest';
import { renderRoute } from '../src/entry-server';
import { parseRoute } from '../src/lib/appRoute';
import type { CityLocation } from '../src/engine/types';
import {
  GROUP_COHORT_BLUEPRINTS,
  GROUP_TRIP_DESTINATIONS,
  GROUP_TRIP_FAQS,
  GROUP_TRIP_HEADLINE,
  GROUP_TRIP_PATH,
  SAMPLE_GROUP_PRESETS,
  buildGroupTripShareUrl,
  scoreGroupDestinations,
} from '../src/data/groupTripPlanner';
import { decodeGroupTripHash } from '../src/components/GroupTripModal';
import rawCities from '../src/data/relocationCities.json';
import { SITE_ORIGIN, getRouteMeta } from '../src/seo/routesManifest';

const ALL_CITIES = rawCities as CityLocation[];

describe('Group astrocartography trip planner', () => {
  it('registers the canonical route, metadata, and BreadcrumbList + Article + FAQPage JSON-LD', () => {
    const servedPath = `${GROUP_TRIP_PATH}/`;
    expect(parseRoute(servedPath)).toBe(GROUP_TRIP_PATH);

    const meta = getRouteMeta(servedPath);
    expect(meta?.canonical).toBe(SITE_ORIGIN + servedPath);
    expect(meta?.ogType).toBe('article');
    expect(meta?.title.length).toBeGreaterThanOrEqual(15);
    expect(meta?.title.length).toBeLessThanOrEqual(80);
    expect(meta?.description.length).toBeGreaterThanOrEqual(50);
    expect(meta?.description.length).toBeLessThanOrEqual(165);

    const { html: raw } = renderRoute(servedPath);
    const html = raw.replaceAll('<!-- -->', '');

    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain(GROUP_TRIP_HEADLINE.replaceAll('&', '&amp;'));
    expect(meta?.jsonLd.map((schema) => schema['@type'])).toEqual([
      'BreadcrumbList',
      'Article',
      'FAQPage',
    ]);

    const faqSchema = meta?.jsonLd.find((schema) => schema['@type'] === 'FAQPage');
    expect(faqSchema?.mainEntity).toEqual(
      GROUP_TRIP_FAQS.map(({ question, answer }) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer },
      })),
    );
    for (const { question, answer } of GROUP_TRIP_FAQS) {
      expect(html).toContain(`<summary>${question.replaceAll('&', '&amp;')}</summary>`);
      expect(html).toContain(`<p>${answer.replaceAll('&', '&amp;')}</p>`);
    }
  });

  it('resolves all 24 group destinations and computes deterministic floor-protected overlap scores for 3–5 traveler presets', () => {
    const cityMap = new Map(ALL_CITIES.map((c) => [c.id, c]));
    expect(GROUP_TRIP_DESTINATIONS).toHaveLength(24);
    const groupCities = GROUP_TRIP_DESTINATIONS.map((spec) => {
      const hit = cityMap.get(spec.id);
      expect(hit, `Missing city id ${spec.id}`).toBeDefined();
      return hit!;
    });

    for (const preset of SAMPLE_GROUP_PRESETS) {
      const ranked = scoreGroupDestinations(preset.travelers, groupCities, {
        zeroFrictionFirst: true,
      });
      expect(ranked).toHaveLength(24);
      // Verify zero-friction sorting invariant: once a friction city appears, no zero-friction city follows
      let sawFriction = false;
      for (const entry of ranked) {
        expect(entry.harmonyScore).toBeGreaterThanOrEqual(0);
        expect(entry.harmonyScore).toBeLessThanOrEqual(100);
        expect(entry.memberReads).toHaveLength(preset.travelers.length);
        expect(entry.minScore).toBeLessThanOrEqual(entry.maxScore);
        if (!entry.isZeroFriction) sawFriction = true;
        if (sawFriction) {
          expect(entry.isZeroFriction).toBe(false);
        }
      }
    }
  });

  it('encodes client-only #trip= share links compatible with GroupTripModal decoder and honors initials-only privacy', () => {
    const preset = SAMPLE_GROUP_PRESETS[0];
    const fullUrl = buildGroupTripShareUrl(preset.travelers, {
      title: 'Friends Reunion',
      initialsOnly: false,
      origin: SITE_ORIGIN,
    });
    expect(fullUrl.startsWith(`${SITE_ORIGIN}/#trip=`)).toBe(true);
    const decodedFull = decodeGroupTripHash(fullUrl.slice(fullUrl.indexOf('#')));
    expect(decodedFull?.p).toHaveLength(preset.travelers.length);
    expect(decodedFull?.p[0]?.l).toBe('Maya');

    const privateUrl = buildGroupTripShareUrl(preset.travelers, {
      title: 'Friends Reunion',
      initialsOnly: true,
      origin: SITE_ORIGIN,
    });
    const decodedPrivate = decodeGroupTripHash(privateUrl.slice(privateUrl.indexOf('#')));
    expect(decodedPrivate?.p[0]?.l).toBe('MA');
    expect(decodedPrivate?.p[0]?.c).toBeUndefined();
  });

  it('renders interactive scorer, city compare + AI 3-City Dossier bridge, first-party email capture, and truthful pricing', () => {
    const { html: raw } = renderRoute(`${GROUP_TRIP_PATH}/`);
    const html = raw.replaceAll('<!-- -->', '');

    // Interactive overlap scorer + cohort blueprints
    expect(html).toContain('Interactive group city overlap scorer (2–6 travelers)');
    expect(html).toContain('Floor-protected harmony model');
    expect(html).toContain('Private #trip= invite link');
    for (const bp of GROUP_COHORT_BLUEPRINTS) {
      expect(html).toContain(bp.headline.replaceAll('&', '&amp;'));
      expect(html).toContain(`href="${bp.globeHref.replaceAll('&', '&amp;')}"`);
    }

    // City Compare + AI 3-City Dossier bridge
    expect(html).toContain('href="/?mode=ai-dossier"');
    expect(html).toContain('href="/sample-report/#sample-ai-dossier-title"');
    expect(html).toContain('href="/compare-cities/"');
    expect(html).toContain('href="/compare-cities/lisbon-vs-tokyo/"');
    expect(html).toContain('href="/compare-cities/tokyo-vs-new-york/"');

    // First-party email capture (EmailSummaryCard)
    expect(html).toContain('Email my astrocartography summary');
    expect(html).toContain('type="email"');
    expect(html).toContain('name="website"');

    // Truthful one-time pricing anchors (no fabricated subscriptions)
    expect(html).toContain('Free 3D Globe &amp; 48 Lines');
    expect(html).toContain('$19 one-time');
    expect(html).toContain('$29 one-time');
    expect(html).toContain('$49 one-time');
    expect(html).toContain('no subscription');
    expect(html).toContain('14-day refund policy');
    expect(html).toContain('href="/sample-report/#personal"');
    expect(html).toContain('href="/terms/"');
    expect(html.toLowerCase()).not.toContain('/month');
    expect(html.toLowerCase()).not.toContain('per month');
  });

  it('links bidirectionally from home, lines hub, couples tool, travel scenario, digital nomads, honeymoon, and sample report', () => {
    const servedPath = `${GROUP_TRIP_PATH}/`;
    for (const source of [
      '/',
      '/lines/',
      '/couples-astrocartography/',
      '/astrocartography-for-travel/',
      '/for-digital-nomads/',
      '/honeymoon-astrocartography/',
      '/sample-report/',
    ]) {
      const { html } = renderRoute(source);
      expect(html, `${source} missing link to ${servedPath}`).toContain(`href="${servedPath}"`);
    }
  });
});
