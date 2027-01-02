import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FALLBACK_ATTEMPT_TIMEOUT_MS,
  MIN_FALLBACK_TIMEOUT_MS,
  PRIMARY_ATTEMPT_TIMEOUT_MS,
  SINGLE_MODEL_TIMEOUT_MS,
  UPSTREAM_TIMEOUT_MS,
  WORKERS_AI_LLAMA_MODEL,
  WORKERS_AI_MISTRAL_MODEL,
  extractJsonObject,
  onRequest,
  onRequestPost,
  resolveAiProvider,
  resolveDossierMaxTokens,
} from '../functions/api/ai-dossier';
import {
  ALLOWED_DOSSIER_CITIES,
  ALLOWED_DOSSIER_CLIMATES,
  ALLOWED_DOSSIER_COUNTRIES,
} from '../functions/_lib/ai-dossier-atlas';
import {
  BANNED_DOSSIER_TERMS,
  SYSTEM_PROMPT_BY_LOCALE,
  WATCH_OUT_PREFIX_BY_LOCALE,
  buildAiDossierSystemPrompt,
  buildAiDossierUserPrompt,
  buildDeterministicDossier,
  buildSafeDossierPayload,
  coerceToNarrativeString,
  hasEnglishLeakage,
  normalizeAiLocale,
  sanitizeAiDossierInput,
  validateAiDossierOutput,
  type AiDossierLocale,
  type SanitizedAiDossierInput,
} from '../src/lib/aiDossier';
import { AiRelocationDossierPanel } from '../src/components/AiRelocationDossier';
import { computeNextFocusTarget } from '../src/lib/modalFocus';
import {
  computeCautionCities,
  computeChartFromBirthInput,
  computeChartSignature,
  computeParanCrossings,
  computePersonalTransits,
  computeRelocatedDiff,
  findParansForLatitude,
  scoreCities,
} from '../src/engine';
import type { CityLocation, Planet } from '../src/engine/types';
import rawCities from '../src/data/relocationCities.json';

const ALL_CITIES = rawCities as CityLocation[];
const ALL_PLANETS: Planet[] = [
  'Sun',
  'Moon',
  'Mercury',
  'Venus',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
  'Pluto',
  'Chiron',
  'NorthNode',
];

function makeSamplePayload(): SanitizedAiDossierInput {
  return {
    focus: 'Overall',
    intent: 'fresh-start',
    subjectStyle: 'personal',
    signature: {
      dominantPlanet: 'Jupiter',
      dominantAngle: 'ASC',
      primaryCorridor: 'Western Europe',
      headline: 'Horizons widen wherever curiosity leads',
    },
    topCities: [
      {
        name: 'Lisbon',
        country: 'Portugal',
        vibe: 'Sunlit Atlantic craft',
        climate: 'Mild coastal winters',
        costTier: 'moderate',
        terrain: 'coastal',
        walkableSafe: true,
        nomadFriendly: true,
        overallScore: 86,
        scores: { Career: 82, Love: 88, Wealth: 80, Peace: 85, Nomad: 90 },
        leadLine: { planet: 'Venus', angle: 'DSC', distanceKm: 42, orbPercent: 96 },
        secondaryLines: [{ planet: 'Jupiter', angle: 'ASC', distanceKm: 165, orbPercent: 54 }],
        relocatedAscSign: 'Libra',
        relocatedMcSign: 'Cancer',
        paranCount: 2,
      },
      {
        name: 'Kyoto',
        country: 'Japan',
        vibe: 'Quiet craft sanctuary',
        climate: 'Four lyrical seasons',
        costTier: 'moderate',
        terrain: 'sanctuary',
        walkableSafe: true,
        nomadFriendly: true,
        overallScore: 82,
        scores: { Career: 78, Love: 80, Wealth: 76, Peace: 91, Nomad: 82 },
        leadLine: { planet: 'Moon', angle: 'IC', distanceKm: 64, orbPercent: 92 },
        secondaryLines: [],
        relocatedAscSign: 'Taurus',
        relocatedMcSign: 'Aquarius',
        paranCount: 1,
      },
      {
        name: 'Montreal',
        country: 'Canada',
        vibe: 'Bilingual creative warmth',
        climate: 'Crisp four seasons',
        costTier: 'moderate',
        terrain: 'metropolis',
        walkableSafe: true,
        nomadFriendly: true,
        overallScore: 79,
        scores: { Career: 85, Love: 74, Wealth: 81, Peace: 72, Nomad: 78 },
        leadLine: { planet: 'Sun', angle: 'MC', distanceKm: 92, orbPercent: 84 },
        secondaryLines: [],
        relocatedAscSign: 'Leo',
        relocatedMcSign: 'Taurus',
        paranCount: 0,
      },
    ],
    warningCities: [
      {
        name: 'Zurich',
        country: 'Switzerland',
        frictionScore: 84,
        planet: 'Saturn',
        angle: 'MC',
        distanceKm: 28,
      },
    ],
    transitWindows: [
      {
        monthLabel: 'May 2026',
        transitPlanet: 'Jupiter',
        aspect: 'trine',
        targetLabel: 'Natal Venus',
        cityName: 'Lisbon',
        tone: 'harmonious',
      },
      {
        monthLabel: 'Sep 2026',
        transitPlanet: 'Saturn',
        aspect: 'trine',
        targetLabel: 'Relocated MC',
        cityName: 'Montreal',
        tone: 'nuanced',
      },
    ],
    stabilitySummary: {
      highCount: 210,
      mediumCount: 64,
      sensitiveCount: 17,
      averageSpread: 3.4,
    },
  };
}

function makePostRequest(
  body: unknown,
  ip = '198.51.100.10',
  options?: {
    origin?: string | null;
    referer?: string | null;
    contentType?: string;
    rawBody?: string;
  },
) {
  const headers: Record<string, string> = {
    'Content-Type': options?.contentType ?? 'application/json',
    'cf-connecting-ip': ip,
  };
  if (options?.origin !== null) {
    headers.Origin = options?.origin ?? 'https://mapyourstars.com';
  }
  if (options?.referer) {
    headers.Referer = options.referer;
  }
  return new Request('https://mapyourstars.com/api/ai-dossier', {
    method: 'POST',
    headers,
    body: options?.rawBody ?? JSON.stringify(body),
  });
}

function getWordNgrams(text: string, n: number): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const out = new Set<string>();
  for (let i = 0; i <= words.length - n; i++) {
    out.add(words.slice(i, i + n).join(' '));
  }
  return out;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Zero-PII AI Relocation Dossier sanitizer & engine bridge', () => {
  it('strips raw birth dates, times, birthplaces, coordinates, emails, vibe, headline, and unknown fields', () => {
    const dirty = {
      ...makeSamplePayload(),
      birthDate: '1992-07-19',
      birthTime: '06:42',
      birthplace: 'Reading, PA',
      email: 'private@example.com',
      lat: 40.3356,
      lon: -75.9269,
      name: 'Private Person',
      signature: {
        dominantPlanet: 'Venus',
        dominantAngle: 'DSC',
        primaryCorridor: 'Born 1992-07-19 at 06:42',
        headline: 'Contact private@example.com',
      },
      topCities: [
        {
          ...makeSamplePayload().topCities[0],
          vibe: '40.3356°N -75.9269°W secret coord',
          birthDate: '1992-07-19',
        },
      ],
    };

    const clean = sanitizeAiDossierInput(dirty);
    expect(clean).not.toBeNull();
    const serialized = JSON.stringify(clean);
    expect(serialized).not.toContain('1992-07-19');
    expect(serialized).not.toContain('06:42');
    expect(serialized).not.toContain('Reading, PA');
    expect(serialized).not.toContain('private@example.com');
    expect(serialized).not.toContain('40.3356');
    expect(serialized).not.toContain('Private Person');
    expect(clean?.signature).toBeUndefined();
    expect(clean?.topCities[0].vibe).toBeUndefined();
    expect(clean?.topCities[0].name).toBe('Lisbon');
  });

  it('intercepts 100% of synthetic phone numbers, person names, dates, times, coords, SSNs, URLs, and handles', async () => {
    const adversarialValues = [
      'Jordan Rivera 202-555-0199',
      '+1 (415) 555-0142',
      '+44 20 7946 0958',
      'Jordan Rivera',
      'July 19, 1992',
      '1992-07-19',
      '19 Jul 1992',
      '19920719',
      '6:42 PM',
      '6pm',
      '11 am',
      '40.3356°N -75.9269°W',
      '38.72, -9.14',
      "40° 20'",
      '123-45-6789',
      'https://evil.test',
      '@jordanrivera',
    ];

    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => {
      return new Response(JSON.stringify({ choices: [] }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    for (let i = 0; i < adversarialValues.length; i++) {
      const token = adversarialValues[i];
      const base = makeSamplePayload();
      const tainted = {
        ...base,
        signature: {
          dominantPlanet: 'Jupiter' as const,
          dominantAngle: 'MC' as const,
          primaryCorridor: token,
          headline: token,
        },
        topCities: [
          {
            ...base.topCities[0],
            vibe: token,
            climate: token,
          },
          {
            ...base.topCities[1],
            name: token,
          },
        ],
        transitWindows: [
          {
            ...base.transitWindows[0],
            targetLabel: token,
          },
        ],
      };

      const sanitized = sanitizeAiDossierInput(tainted);
      expect(sanitized, `token=${token}`).not.toBeNull();
      const cleanJson = JSON.stringify(sanitized);
      expect(cleanJson, `sanitizer leaked ${token}`).not.toContain(token);
      expect(sanitized?.signature, `signature not dropped for ${token}`).toBeUndefined();
      expect(sanitized?.topCities[0].vibe).toBeUndefined();
      expect(sanitized?.topCities[0].climate).toBeUndefined();
      expect(sanitized?.topCities.map((c) => c.name)).toEqual(['Lisbon']);
      expect(sanitized?.transitWindows).toHaveLength(0);

      fetchMock.mockClear();
      const res = await onRequestPost({
        request: makePostRequest(tainted, `198.51.101.${i}`),
        env: { OPENAI_API_KEY: 'sk-mock-pii-audit' },
      });
      expect(res.status).toBe(200);
      const bodyText = await res.text();
      expect(bodyText, `API response echoed ${token}`).not.toContain(token);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const upstreamBody = String(fetchMock.mock.calls[0]?.[1]?.body ?? '');
      expect(upstreamBody, `Upstream LLM received ${token}`).not.toContain(token);
    }

    // Explicitly verify benign vibe & headline are also never echoed or sent to LLM
    const benign = sanitizeAiDossierInput(makeSamplePayload());
    expect(benign?.topCities[0].vibe).toBeUndefined();
    expect(benign?.signature?.headline).toBeUndefined();
    expect(benign?.signature?.primaryCorridor).toBe('Western Europe');
    const userPrompt = buildAiDossierUserPrompt(benign!);
    expect(userPrompt).not.toContain('Sunlit Atlantic craft');
    expect(userPrompt).not.toContain('Horizons widen wherever curiosity leads');
  });

  it('allows legitimate computeChartSignature regional corridors through allowlist', () => {
    const validCorridors = [
      'Europe Corridor (12°E)',
      'Europe – Asia Arc',
      'Americas Meridian (74°W)',
      'Western Europe',
      'Asia–Pacific Meridian (139°E)',
      'Africa & Middle East Corridor (31°E)',
      'Europe–Africa Meridian (0°)',
      'Pacific Rim Meridian (180°)',
    ];

    for (const corridor of validCorridors) {
      const payload = makeSamplePayload();
      payload.signature = {
        dominantPlanet: 'Jupiter',
        dominantAngle: 'MC',
        primaryCorridor: corridor,
      };
      const clean = sanitizeAiDossierInput(payload);
      expect(clean?.signature?.primaryCorridor, corridor).toBe(corridor);
    }
  });

  it('builds a strictly non-PII payload directly from real VSOP87 engine results', () => {
    const birthInput = {
      birthDate: '1994-06-21',
      birthTime: '18:45',
      tz: 'Europe/Lisbon',
      lat: 38.7223,
      lon: -9.1393,
      city: 'Lisbon',
      country: 'Portugal',
    };
    const { lines } = computeChartFromBirthInput(birthInput);
    const ranked = scoreCities(lines, ALL_CITIES);
    const top3 = ranked.slice(0, 3);
    const parans = computeParanCrossings(lines);
    const signature = computeChartSignature(lines, ranked, parans);
    const cautions = computeCautionCities(lines, ALL_CITIES, 2, new Set(top3.map((c) => c.city.id)));
    const transits = computePersonalTransits(birthInput, ranked.slice(0, 8), 2026, 2027);

    const diffs = new Map(
      top3.map((c) => [c.city.id, computeRelocatedDiff(birthInput, c.city.lat, c.city.lon)]),
    );
    const paranCounts = new Map(
      top3.map((c) => [c.city.id, findParansForLatitude(c.city.lat, parans, 1.25).length]),
    );

    const payload = buildSafeDossierPayload({
      focus: 'Love',
      intent: 'love',
      chartSignature: signature,
      topCities: top3,
      cautionCities: cautions,
      personalTransits: transits,
      relocatedDiffsByCityId: diffs,
      paranCountsByCityId: paranCounts,
    });

    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain('1994-06-21');
    expect(serialized).not.toContain('18:45');
    expect(serialized).not.toContain('38.7223');
    expect(serialized).not.toContain('-9.1393');
    expect(payload.topCities).toHaveLength(3);
    expect(payload.topCities[0].vibe).toBeUndefined();
    expect(payload.signature?.headline).toBeUndefined();
    expect(payload.topCities[0].relocatedAscSign).toBeTruthy();
    expect(payload.warningCities.length).toBeGreaterThanOrEqual(1);
    expect(sanitizeAiDossierInput(payload)?.signature?.primaryCorridor).toBe(
      signature.primaryCorridor,
    );
  });

  it('produces complete, compliance-clean deterministic dossiers with proper single-city grammar and zero repetition', () => {
    const payload = makeSamplePayload();
    const dossier = buildDeterministicDossier(payload, '2027-01-01T00:00:00.000Z');
    expect(dossier.mode).toBe('deterministic-editorial');
    expect(dossier.cityChapters).toHaveLength(3);
    expect(dossier.cityChapters[0].cityName).toBe('Lisbon');
    expect(dossier.cityChapters[0].careerNarrative).toContain('Career');
    expect(dossier.cityChapters[0].loveNarrative).toContain('Love');
    expect(dossier.cityChapters[0].wealthNarrative).toContain('Wealth');
    expect(dossier.warningLinesBrief.zones).toHaveLength(1);
    expect(dossier.warningLinesBrief.zones[0].cityName).toBe('Zurich');
    expect(dossier.twelveMonthTimeline).toHaveLength(4);
    expect(dossier.monographBridgeTeaser.city4To20Hook).toContain('17');
    expect(dossier.monographBridgeTeaser.timingCliffhanger).toContain('Sep 2026');

    // Single-city subject-verb agreement (with and without signature)
    const singleWithSig = buildDeterministicDossier(
      { ...payload, topCities: [payload.topCities[0]] },
      '2027-01-01T00:00:00.000Z',
    );
    expect(singleWithSig.emotionalOpening).toContain('Lisbon rises to the surface because its geometry');
    expect(singleWithSig.emotionalOpening).not.toMatch(/\bLisbon rise\b/);
    expect(singleWithSig.emotionalOpening).not.toContain('their geometry');

    const singleNoSig = buildDeterministicDossier(
      { ...payload, signature: undefined, topCities: [payload.topCities[0]] },
      '2027-01-01T00:00:00.000Z',
    );
    expect(singleNoSig.emotionalOpening).toContain('Lisbon stands out');
    expect(singleNoSig.emotionalOpening).not.toMatch(/\bLisbon stand\b/);

    // Zero 6-gram overlap between emotionalOpening and cityChapters[0].emotionalAtmosphere across all 12 planets
    for (const planet of ALL_PLANETS) {
      const p = makeSamplePayload();
      p.signature = { dominantPlanet: planet, dominantAngle: 'MC', primaryCorridor: 'Western Europe' };
      p.topCities[0].leadLine = { planet, angle: 'MC', distanceKm: 42, orbPercent: 95 };
      const d = buildDeterministicDossier(p, '2027-01-01T00:00:00.000Z');
      const openGrams = getWordNgrams(d.emotionalOpening, 6);
      const cityGrams = getWordNgrams(d.cityChapters[0].emotionalAtmosphere, 6);
      const overlaps = [...openGrams].filter((g) => cityGrams.has(g));
      expect(overlaps, `6-gram overlap for ${planet}: ${overlaps.join(' | ')}`).toEqual([]);

      // Zero accidental doubled consecutive words (e.g. "favoring favoring")
      expect(d.emotionalOpening, `doubled word for ${planet}`).not.toMatch(/\b([a-z]{3,})\s+\1\b/i);

      // Also confirm deterministic output passes strict output validator (zero PII / AI-slop hits)
      expect(
        validateAiDossierOutput(d, p, 'Validator Check', '2027-01-01T00:00:00.000Z'),
        `deterministic output failed validator for ${planet}`,
      ).not.toBeNull();
    }

    const text = JSON.stringify(dossier).toLowerCase();
    for (const banned of BANNED_DOSSIER_TERMS) {
      expect(text).not.toContain(banned);
    }
    expect(text).not.toMatch(/\$\d/);
  });

  it('keeps functions/_lib/ai-dossier-atlas.ts aligned with all 291 cities in relocationCities.json', () => {
    const fold = (s: string) =>
      s
        .replace(/ø/gi, 'o')
        .replace(/ł/gi, 'l')
        .replace(/İ/g, 'i')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toLowerCase();
    expect(ALL_CITIES.length).toBe(291);
    const expectedClimates = new Set<string>();
    for (const city of ALL_CITIES) {
      expect(
        ALLOWED_DOSSIER_CITIES.has(fold(city.name)),
        `missing city in atlas allowlist: ${city.name}`,
      ).toBe(true);
      expect(
        ALLOWED_DOSSIER_COUNTRIES.has(fold(city.country)),
        `missing country in atlas allowlist: ${city.country}`,
      ).toBe(true);
      if (city.climate) {
        const foldedClimate = fold(city.climate);
        expectedClimates.add(foldedClimate);
        expect(
          ALLOWED_DOSSIER_CLIMATES.has(foldedClimate),
          `missing climate in atlas allowlist: ${city.climate}`,
        ).toBe(true);
      }
    }
    expect(expectedClimates.size).toBe(234);
    expect(ALLOWED_DOSSIER_CLIMATES.size).toBe(expectedClimates.size);
    expect(ALLOWED_DOSSIER_CLIMATES.has('mild coastal winters')).toBe(true);
    expect(ALLOWED_DOSSIER_CLIMATES.has('mild jordan rivera')).toBe(false);
    expect(ALLOWED_DOSSIER_CITIES.has('montreal')).toBe(true);
    expect(ALLOWED_DOSSIER_CITIES.has('sao paulo')).toBe(true);
    expect(ALLOWED_DOSSIER_CITIES.has('jordan rivera')).toBe(false);
  });

  it('strips non-atlas climate strings including keyword-stuffed names while preserving valid atlas climates', async () => {
    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => {
      return new Response(JSON.stringify({ choices: [] }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    for (let i = 0; i < 2; i++) {
      const badClimate = i === 0 ? 'Mild Jordan Rivera' : 'Warm Secret Name';
      const sample = makeSamplePayload();
      const tainted = {
        ...sample,
        topCities: [
          { ...sample.topCities[0], climate: badClimate },
          sample.topCities[1],
          sample.topCities[2],
        ],
      };

      const sanitized = sanitizeAiDossierInput(tainted);
      expect(sanitized).not.toBeNull();
      expect(sanitized?.topCities[0].climate).toBeUndefined();
      expect(sanitized?.topCities[1].climate).toBe('Four lyrical seasons');
      expect(sanitized?.topCities[2].climate).toBe('Crisp four seasons');

      const deterministic = buildDeterministicDossier(sanitized!);
      expect(deterministic.cityChapters[0].wealthNarrative).not.toContain(badClimate);
      expect(deterministic.cityChapters[0].wealthNarrative.toLowerCase()).not.toContain(
        badClimate.replace(/^(?:mild|warm)\s+/i, '').toLowerCase(),
      );

      const userPrompt = buildAiDossierUserPrompt(sanitized!);
      expect(userPrompt).not.toContain(badClimate);

      fetchMock.mockClear();
      const res = await onRequestPost({
        request: makePostRequest(tainted, `198.51.102.${i}`),
        env: { OPENAI_API_KEY: 'sk-mock-climate-audit' },
      });
      expect(res.status).toBe(200);
      const bodyText = await res.text();
      expect(bodyText.toLowerCase()).not.toContain(badClimate.toLowerCase());
      expect(bodyText.toLowerCase()).not.toContain(
        badClimate.replace(/^(?:mild|warm)\s+/i, '').toLowerCase(),
      );
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const upstreamBody = String(fetchMock.mock.calls[0]?.[1]?.body ?? '');
      expect(upstreamBody.toLowerCase()).not.toContain(badClimate.toLowerCase());
      expect(upstreamBody.toLowerCase()).not.toContain(
        badClimate.replace(/^(?:mild|warm)\s+/i, '').toLowerCase(),
      );
    }

    // Valid atlas climates pass through cleanly
    const clean = sanitizeAiDossierInput(makeSamplePayload());
    expect(clean?.topCities.map((c) => c.climate)).toEqual([
      'Mild coastal winters',
      'Four lyrical seasons',
      'Crisp four seasons',
    ]);
    const validDossier = buildDeterministicDossier(clean!);
    expect(validDossier.cityChapters[0].wealthNarrative).toContain('mild coastal winters');
    expect(validDossier.cityChapters[1].wealthNarrative).toContain('four lyrical seasons');
    expect(validDossier.cityChapters[2].wealthNarrative).toContain('crisp four seasons');
  });

  it('preserves strict input-side PII checks for whole-hour times and generic labels', () => {
    for (const token of ['7 am', '6 pm', 'street', 'born', 'mobile']) {
      const sample = makeSamplePayload();
      const tainted = {
        ...sample,
        signature: {
          dominantPlanet: 'Jupiter' as const,
          dominantAngle: 'ASC' as const,
          primaryCorridor: 'Western Europe',
          headline: `Walk a quiet ${token}`,
        },
      };
      const clean = sanitizeAiDossierInput(tainted);
      expect(clean?.signature, `input sanitizer must still reject ${token}`).toBeUndefined();
    }
  });

  it('keeps the KV-Cache system prompt static with monographBridgeTeaser, concise word budget, and anti-slop rules', () => {
    const sys = buildAiDossierSystemPrompt();
    const sysAgain = buildAiDossierSystemPrompt();
    expect(sys).toBe(sysAgain);
    expect(sys).toContain('CONCISE WORD BUDGET');
    expect(sys).toContain('monographBridgeTeaser');
    expect(sys).toContain('city4To20Hook');
    expect(sys).toContain('timingCliffhanger');
    expect(sys).toContain('seamlessly');
    expect(sys).toContain('delve');
    expect(sys).not.toContain('Lisbon');
  });
});

describe('POST /api/ai-dossier Cloudflare Pages Function', () => {
  it('calibrates upstream timeout budget for Workers AI dual-model failover (22s single, 21s+14s <= 35s total)', () => {
    expect(SINGLE_MODEL_TIMEOUT_MS).toBe(22_000);
    expect(PRIMARY_ATTEMPT_TIMEOUT_MS).toBe(21_000);
    expect(FALLBACK_ATTEMPT_TIMEOUT_MS).toBe(14_000);
    expect(UPSTREAM_TIMEOUT_MS).toBe(35_000);
    expect(PRIMARY_ATTEMPT_TIMEOUT_MS + FALLBACK_ATTEMPT_TIMEOUT_MS).toBeLessThanOrEqual(
      UPSTREAM_TIMEOUT_MS,
    );
    expect(PRIMARY_ATTEMPT_TIMEOUT_MS + MIN_FALLBACK_TIMEOUT_MS).toBeLessThanOrEqual(
      UPSTREAM_TIMEOUT_MS,
    );
    expect(resolveDossierMaxTokens(1)).toBe(950);
    expect(resolveDossierMaxTokens(2)).toBe(1150);
    expect(resolveDossierMaxTokens(3)).toBe(1350);
  });

  it('returns 405 with no-store and noindex headers on non-POST requests', () => {
    const res = onRequest();
    expect(res.status).toBe(405);
    expect(res.headers.get('Allow')).toBe('POST');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
  });

  it('enforces strict same-origin (403) and JSON Content-Type (415)', async () => {
    const crossOrigin = await onRequestPost({
      request: makePostRequest(makeSamplePayload(), '198.51.100.11', {
        origin: 'https://evil.example',
      }),
      env: {},
    });
    expect(crossOrigin.status).toBe(403);

    const missingOriginAndReferer = await onRequestPost({
      request: makePostRequest(makeSamplePayload(), '198.51.100.16', {
        origin: null,
        referer: null,
      }),
      env: {},
    });
    expect(missingOriginAndReferer.status).toBe(403);

    const sameOriginRefererOnly = await onRequestPost({
      request: makePostRequest(makeSamplePayload(), '198.51.100.17', {
        origin: null,
        referer: 'https://mapyourstars.com/sample-report/',
      }),
      env: {},
    });
    expect(sameOriginRefererOnly.status).toBe(200);

    const wrongContentType = await onRequestPost({
      request: makePostRequest(makeSamplePayload(), '198.51.100.18', {
        contentType: 'text/plain',
      }),
      env: {},
    });
    expect(wrongContentType.status).toBe(415);

    const jsonWithCharset = await onRequestPost({
      request: makePostRequest(makeSamplePayload(), '198.51.100.19', {
        contentType: 'application/json; charset=utf-8',
      }),
      env: {},
    });
    expect(jsonWithCharset.status).toBe(200);

    const badPayload = await onRequestPost({
      request: makePostRequest({ focus: 'Overall', topCities: [] }, '198.51.100.12'),
      env: {},
    });
    expect(badPayload.status).toBe(400);
  });

  it('returns a rich deterministic 3-city dossier when no upstream AI secret is configured', async () => {
    const res = await onRequestPost({
      request: makePostRequest(makeSamplePayload(), '198.51.100.13'),
      env: {},
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const json = (await res.json()) as {
      ok: boolean;
      zeroPiiEnforced: boolean;
      fallbackUsed: boolean;
      dossier: ReturnType<typeof buildDeterministicDossier>;
    };
    expect(json.ok).toBe(true);
    expect(json.zeroPiiEnforced).toBe(true);
    expect(json.fallbackUsed).toBe(false);
    expect(json.dossier.mode).toBe('deterministic-editorial');
    expect(json.dossier.cityChapters.map((c) => c.cityName)).toEqual([
      'Lisbon',
      'Kyoto',
      'Montreal',
    ]);
  });

  it('resolves pluggable OpenAI-compatible providers cleanly without leaking keys', () => {
    const deepseek = resolveAiProvider({ DEEPSEEK_API_KEY: 'sk-test-ds' });
    expect(deepseek?.endpointUrl).toBe('https://api.deepseek.com/v1/chat/completions');
    expect(deepseek?.model).toBe('deepseek-chat');

    const custom = resolveAiProvider({
      AI_API_KEY: 'sk-test-custom',
      AI_API_BASE_URL: 'https://llm.example.com/v1/',
      AI_MODEL: 'custom-editorial-1',
    });
    expect(custom?.endpointUrl).toBe('https://llm.example.com/v1/chat/completions');
    expect(custom?.model).toBe('custom-editorial-1');
  });

  it('synthesizes live AI JSON when an upstream OpenAI-compatible key is bound and validates zero PII', async () => {
    const sample = makeSamplePayload();
    const mockAiPayload = buildDeterministicDossier(sample);
    mockAiPayload.title = 'Lisbon, Kyoto & Montreal: A Quiet Return to Yourself';

    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => {
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(mockAiPayload) } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await onRequestPost({
      request: makePostRequest(
        { ...sample, birthDate: '1989-12-13', birthTime: '05:17' },
        '198.51.100.14',
      ),
      env: { OPENAI_API_KEY: 'sk-mock-key' },
    });

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.openai.com/v1/chat/completions');
    expect(String(init?.body)).not.toContain('1989-12-13');
    expect(String(init?.body)).not.toContain('05:17');
    const parsedReq = JSON.parse(String(init?.body)) as { max_tokens: number; temperature: number };
    expect(parsedReq.max_tokens).toBe(1350);
    expect(parsedReq.temperature).toBe(0.65);

    const json = (await res.json()) as {
      ok: boolean;
      fallbackUsed: boolean;
      dossier: ReturnType<typeof buildDeterministicDossier>;
    };
    expect(json.ok).toBe(true);
    expect(json.fallbackUsed).toBe(false);
    expect(json.dossier.mode).toBe('live-ai');
    expect(json.dossier.title).toBe('Lisbon, Kyoto & Montreal: A Quiet Return to Yourself');

    // Verify 1-city and 2-city requests use tightened <=950 and <=1150 max_tokens caps
    for (const [cityCount, expectedTokens] of [
      [1, 950],
      [2, 1150],
    ] as const) {
      fetchMock.mockClear();
      const subset = { ...sample, topCities: sample.topCities.slice(0, cityCount) };
      const subsetRes = await onRequestPost({
        request: makePostRequest(subset, `198.51.100.${50 + cityCount}`),
        env: { OPENAI_API_KEY: 'sk-mock-key' },
      });
      expect(subsetRes.status).toBe(200);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const subsetReq = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? '{}')) as {
        max_tokens: number;
      };
      expect(subsetReq.max_tokens).toBe(expectedTokens);
    }
  });

  it('allows natural Kinfolk/Monocle travel prose in LLM output while strictly rejecting real PII and banned terms', async () => {
    const sample = makeSamplePayload();
    const editorialCandidate = buildDeterministicDossier(sample);
    editorialCandidate.cityChapters[0].firstStepRitual =
      'Wake early and walk a quiet side street at 7 am before the cafe rush.';
    editorialCandidate.cityChapters[0].emotionalAtmosphere =
      'Follow a tree-lined avenue at 6 pm for an apt rhythm born of Atlantic trade.';
    editorialCandidate.cityChapters[0].careerNarrative =
      'Career (82/100): Plan mobile workdays along the blvd with strong cell reception.';

    const validated = validateAiDossierOutput(
      editorialCandidate,
      sample,
      'Editorial AI Synthesis',
      '2027-01-01T00:00:00.000Z',
    );
    expect(validated).not.toBeNull();
    expect(validated?.mode).toBe('live-ai');
    expect(validated?.cityChapters[0].firstStepRitual).toContain(
      'walk a quiet side street at 7 am',
    );
    expect(validated?.cityChapters[0].emotionalAtmosphere).toContain(
      'tree-lined avenue at 6 pm',
    );
    expect(validated?.cityChapters[0].emotionalAtmosphere).toContain(
      'apt rhythm born of Atlantic trade',
    );
    expect(validated?.cityChapters[0].careerNarrative).toContain(
      'mobile workdays along the blvd',
    );
    expect(validated?.cityChapters[0].careerNarrative).toContain('cell reception');

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            choices: [{ message: { content: JSON.stringify(editorialCandidate) } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const liveRes = await onRequestPost({
      request: makePostRequest(sample, '198.51.100.25'),
      env: { OPENAI_API_KEY: 'sk-mock-editorial-prose' },
    });
    expect(liveRes.status).toBe(200);
    const liveJson = (await liveRes.json()) as {
      ok: boolean;
      fallbackUsed: boolean;
      dossier: ReturnType<typeof buildDeterministicDossier>;
    };
    expect(liveJson.ok).toBe(true);
    expect(liveJson.fallbackUsed).toBe(false);
    expect(liveJson.dossier.mode).toBe('live-ai');

    // Real PII, precise/tz times, coordinates, SSN, URLs, handles, and explicit labels must still fail
    for (const badNarrative of [
      'Reach out at private@example.com for details',
      'Call Jordan at 202-555-0199',
      'Anchored to 1992-07-19 energy',
      'Echoing July 19, 1992 skies',
      'Born at 06:42 sharp',
      'Marked at 6:42 PM',
      'Timed at 7 am UTC',
      'Centered on 38.7223, -9.1393',
      'Latitude 40.3356°N holds focus',
      'Record 123-45-6789 noted',
      'See https://evil.test for maps',
      'Follow @jordanrivera for tips',
      'Your dob shapes this arc',
      'Your birthdate anchors this city',
      'Keep your passport ready',
      'My name is Jordan',
      'Call me Jordan anytime',
      'Save this phone number',
      'Psychic Fortune-Telling Guaranteed Results',
      'Delve into Lisbon effortlessly',
      'Lisbon seamlessly aligns your days',
      'A rich tapestry of horizons',
      'Vibrant Lisbon waits for you',
      'Unlock the power of Venus',
    ]) {
      const tainted = buildDeterministicDossier(sample);
      tainted.cityChapters[0].emotionalAtmosphere = badNarrative;
      expect(
        validateAiDossierOutput(tainted, sample, 'Editorial AI Synthesis'),
        `should reject: ${badNarrative}`,
      ).toBeNull();
    }
  });

  it('rejects AI-slop words and PII leaks in upstream output and falls back cleanly', async () => {
    const sample = makeSamplePayload();
    for (const badTitle of [
      'Psychic Fortune-Telling Guaranteed Results',
      'Delve into Lisbon effortlessly',
      'Lisbon seamlessly aligns your days',
      'A rich tapestry of horizons',
      'Vibrant Lisbon waits for you',
      'Unlock the power of Venus',
      'Call Jordan at 202-555-0199',
    ]) {
      const tainted = buildDeterministicDossier(sample);
      tainted.title = badTitle;
      expect(
        validateAiDossierOutput(tainted, sample, 'Editorial AI Synthesis'),
        `should reject: ${badTitle}`,
      ).toBeNull();
    }

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('upstream error', { status: 503 })),
    );

    const res = await onRequestPost({
      request: makePostRequest(sample, '198.51.100.15'),
      env: { DEEPSEEK_API_KEY: 'sk-mock-down' },
    });
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      ok: boolean;
      fallbackUsed: boolean;
      dossier: ReturnType<typeof buildDeterministicDossier>;
    };
    expect(json.ok).toBe(true);
    expect(json.fallbackUsed).toBe(true);
    expect(json.dossier.mode).toBe('deterministic-editorial');
  });

  it('normalizes Mistral 3.1 24B single/multi-element string arrays, markdown fences, trailing commas, and missing fields safely', () => {
    const sample = makeSamplePayload();
    expect(coerceToNarrativeString(['Lisbon, Kyoto & Montreal'])).toBe('Lisbon, Kyoto & Montreal');
    expect(coerceToNarrativeString(['Morning light lands early.', 'Evening walks stay unhurried.'])).toBe(
      'Morning light lands early. Evening walks stay unhurried.',
    );

    const rawMistral = [
      'Here is your personalized relocation dossier JSON:',
      '```json',
      JSON.stringify(
        [
          {
            title: ['Lisbon, Kyoto & Montreal: Quiet Gravity for Real Weeks'],
            // subtitle intentionally omitted -> falls back cleanly
            emotionalOpening: [
              'Some cities look impressive on a spreadsheet yet leave your shoulders tense by Wednesday afternoon.',
              'Your Venus DSC corridor in Lisbon flips that daily weight into unhurried daylight.',
            ],
            threeCityArc: [
              'Lisbon leads on warm everyday ease while Kyoto trades coastal openness for quiet focus and Montreal sharpens career authorship.',
            ],
            cityChapters: [
              {
                rank: 1,
                cityName: ['Lisbon'],
                archetypeTitle: ['The Atlantic Exhale'],
                emotionalAtmosphere: [
                  'Stepping out at 9 a.m. along sloped streets under Venus DSC (42 km), ordinary tasks stop feeling uphill.',
                  'With Libra Rising, local conversations warm naturally by week three.',
                ],
                careerNarrative: [
                  'Career (82/100): Cancer Midheaven turns client conversations into durable referrals without stiff corporate theater.',
                ],
                // loveNarrative, watchOut, firstStepRitual intentionally omitted -> deterministic backfill
                wealthNarrative: [
                  'Wealth (80/100): Moderate coastal living costs protect a calmer monthly runway while building steady momentum.',
                ],
              },
              {
                rank: 3,
                cityName: ['Montreal'],
                emotionalAtmosphere: [
                  'Crisp Sun MC mornings in Montreal reward direct authorship and brisk weekday studio sessions.',
                ],
              },
              // Kyoto chapter intentionally omitted -> deterministic backfill without stealing Montreal
            ],
            // warningLinesBrief & twelveMonthTimeline intentionally omitted -> deterministic backfill
            monographBridgeTeaser: {
              city4To20Hook: [
                'Your top three leave 17 ranked backups (#04-#20) and 17 clock-sensitive cities waiting in the full 20-city PDF monograph.',
              ],
              timingCliffhanger: [
                'Sep 2026 Saturn trine Relocated MC separates an exploratory scout trip from signing an annual lease.',
              ],
            },
            // closingNote intentionally omitted -> deterministic backfill
          },
        ],
        null,
        2,
      ).replace(/}\s*\]$/, '},\n]'),
      '```',
    ].join('\n');

    const extracted = extractJsonObject(rawMistral);
    expect(extracted).not.toBeNull();

    const validated = validateAiDossierOutput(
      extracted,
      sample,
      'Editorial AI Synthesis',
      '2027-01-02T00:00:00.000Z',
    );
    expect(validated).not.toBeNull();
    expect(validated?.mode).toBe('live-ai');
    expect(validated?.title).toBe('Lisbon, Kyoto & Montreal: Quiet Gravity for Real Weeks');
    expect(validated?.emotionalOpening).toContain('Wednesday afternoon');
    expect(validated?.subtitle.length).toBeGreaterThan(20);
    expect(validated?.cityChapters).toHaveLength(3);
    expect(validated?.cityChapters[0].archetypeTitle).toBe('The Atlantic Exhale');
    expect(validated?.cityChapters[0].loveNarrative).toContain('Love');
    expect(validated?.cityChapters[1].cityName).toBe('Kyoto');
    expect(validated?.cityChapters[1].emotionalAtmosphere).toContain('Kyoto');
    expect(validated?.cityChapters[2].cityName).toBe('Montreal');
    expect(validated?.cityChapters[2].emotionalAtmosphere).toContain('Crisp Sun MC mornings in Montreal');
    expect(validated?.warningLinesBrief.zones).toHaveLength(1);
    expect(validated?.twelveMonthTimeline).toHaveLength(4);
    expect(validated?.monographBridgeTeaser.city4To20Hook).toContain('17 clock-sensitive cities');
    expect(validated?.closingNote).toContain('MapYourStars');

    // Empty shell object must still be rejected so fallback engages
    expect(validateAiDossierOutput({}, sample, 'Editorial AI Synthesis')).toBeNull();

    // PII or banned AI clichés hidden inside Mistral-style arrays (including curly apostrophes) MUST still reject
    const arraySlop = {
      title: ['Delve into Lisbon'],
      emotionalOpening: ['Grounded opening copy for Lisbon under Venus DSC at 42 km.'],
      cityChapters: [{ cityName: 'Lisbon', emotionalAtmosphere: ['Calm streets at dawn.'] }],
    };
    expect(validateAiDossierOutput(arraySlop, sample, 'Editorial AI Synthesis')).toBeNull();

    const curlyApostropheSlop = {
      title: ['Lisbon Horizon'],
      emotionalOpening: ['In today’s fast-paced world, Lisbon softens your commute under Venus DSC.'],
      cityChapters: [{ cityName: 'Lisbon', emotionalAtmosphere: ['Calm streets at dawn.'] }],
    };
    expect(validateAiDossierOutput(curlyApostropheSlop, sample, 'Editorial AI Synthesis')).toBeNull();

    const arrayPii = {
      title: ['Lisbon Horizon'],
      emotionalOpening: ['Grounded opening copy for Lisbon under Venus DSC at 42 km.'],
      cityChapters: [
        { cityName: 'Lisbon', emotionalAtmosphere: ['Reach Jordan at 202-555-0199 today.'] },
      ],
    };
    expect(validateAiDossierOutput(arrayPii, sample, 'Editorial AI Synthesis')).toBeNull();

    // Unwrapped nested array objects + raw literal newline inside JSON string literal
    const rawNewlineAndNestedArrays = `{"title":["Lisbon Horizon"],"emotionalOpening":["Ordinary Tuesdays feel lighter along Venus DSC.\nYour pace steadies by week three."],"cityChapters":[{"cityName":"Lisbon","emotionalAtmosphere":["Morning walks near the river calm a rushed week."]}],"warningLinesBrief":[{"headline":["Watch Zurich"],"summary":["Saturn MC rewards clear stay limits."],"zones":[{"cityName":"Zurich","whatFeelsHeavy":["High accountability under Saturn MC."],"boundaryRule":["Book a 30-day furnished trial first."]}]}],"monographBridgeTeaser":[{"city4To20Hook":["17 more cities and 17 clock-sensitive checks sit in your full PDF monograph."],"timingCliffhanger":["Sep 2026 Saturn trine Relocated MC separates a scout trip from signing a lease."]}]}`;
    const parsedNested = extractJsonObject(rawNewlineAndNestedArrays);
    expect(parsedNested).not.toBeNull();
    const mergedNested = validateAiDossierOutput(
      parsedNested,
      sample,
      'Editorial AI Synthesis',
      '2027-01-02T00:00:00.000Z',
    );
    expect(mergedNested).not.toBeNull();
    expect(mergedNested?.warningLinesBrief.headline).toBe('Watch Zurich');
    expect(mergedNested?.monographBridgeTeaser.city4To20Hook).toContain('17 clock-sensitive');
  });

  it('resolves Cloudflare Workers AI dual-model failover (Llama 3.3 70B <-> Mistral 3.1 24B), opt-out, and AI_BASE_URL alias', () => {
    const cfBase = 'https://api.cloudflare.com/client/v4/accounts/acct-test/ai/v1';

    const defaultCf = resolveAiProvider({
      AI_API_KEY: 'cf-test-token',
      AI_BASE_URL: cfBase,
    });
    expect(defaultCf?.endpointUrl).toBe(`${cfBase}/chat/completions`);
    expect(defaultCf?.model).toBe(WORKERS_AI_LLAMA_MODEL);
    expect(defaultCf?.fallbackModel).toBe(WORKERS_AI_MISTRAL_MODEL);

    const mistralFirst = resolveAiProvider({
      AI_API_KEY: 'cf-test-token',
      AI_API_BASE_URL: cfBase,
      AI_MODEL: 'mistral-small-3.1-24b-instruct',
    });
    expect(mistralFirst?.model).toBe(WORKERS_AI_MISTRAL_MODEL);
    expect(mistralFirst?.fallbackModel).toBe(WORKERS_AI_LLAMA_MODEL);

    const optOut = resolveAiProvider({
      AI_API_KEY: 'cf-test-token',
      AI_API_BASE_URL: cfBase,
      AI_MODEL: WORKERS_AI_LLAMA_MODEL,
      AI_FALLBACK_MODEL: 'none',
    });
    expect(optOut?.fallbackModel).toBeUndefined();

    const explicitFallback = resolveAiProvider({
      AI_API_KEY: 'sk-custom',
      AI_API_BASE_URL: 'https://gateway.example.com/v1',
      AI_MODEL: 'llama-3.3-70b-instruct-fp8-fast',
      AI_FALLBACK_MODEL: 'mistral-small-3.1-24b-instruct',
    });
    expect(explicitFallback?.model).toBe('llama-3.3-70b-instruct-fp8-fast');
    expect(explicitFallback?.fallbackModel).toBe('mistral-small-3.1-24b-instruct');
    expect(PRIMARY_ATTEMPT_TIMEOUT_MS).toBeLessThan(UPSTREAM_TIMEOUT_MS);
  });

  it('fails over automatically from rate-limited primary to AI_FALLBACK_MODEL (Mistral 3.1 24B) and never returns 500', async () => {
    const sample = makeSamplePayload();
    const mistralFallbackBody = {
      title: ['Lisbon, Kyoto & Montreal: Built for Ordinary Tuesdays'],
      emotionalOpening: [
        'You can feel within forty-eight hours when a city stops fighting your nervous system.',
        'Across 291 destinations, Lisbon leads under Venus DSC while Kyoto and Montreal balance pace and career.',
      ],
      cityChapters: [
        {
          cityName: 'Lisbon',
          emotionalAtmosphere: [
            'Venus DSC at 42 km softens weekday mornings along walkable hills and bright neighborhood tables.',
          ],
          careerNarrative: [
            'Career (82/100): Relocated Cancer MC rewards warm authorship and steady word-of-mouth referrals.',
          ],
          loveNarrative: [
            'Love (88/100): Walkable evenings make unforced dinners easier to sustain past month two.',
          ],
          wealthNarrative: [
            'Wealth (80/100): Moderate living costs stretch your runway without trimming daily quality.',
          ],
          watchOut: ['Hold gently: Keep one concrete Friday shipping target so comfort stays creative.'],
          firstStepRitual: ['Book a 72-hour coastal scout and work two ordinary mornings from a local cafe.'],
        },
      ],
    };

    const calledModels: string[] = [];
    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
      async (_url, init) => {
        const body = JSON.parse(String(init?.body ?? '{}')) as { model?: string };
        calledModels.push(String(body.model ?? ''));
        if (calledModels.length === 1) {
          return new Response('rate limit exceeded', { status: 429 });
        }
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: `\`\`\`json\n${JSON.stringify(mistralFallbackBody)}\n\`\`\``,
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      },
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await onRequestPost({
      request: makePostRequest(sample, '198.51.100.41'),
      env: {
        AI_API_KEY: 'cf-test-token',
        AI_API_BASE_URL: 'https://api.cloudflare.com/client/v4/accounts/acct-test/ai/v1',
        AI_MODEL: WORKERS_AI_LLAMA_MODEL,
        AI_FALLBACK_MODEL: WORKERS_AI_MISTRAL_MODEL,
      },
    });
    expect(res.status).toBe(200);
    expect(calledModels).toEqual([WORKERS_AI_LLAMA_MODEL, WORKERS_AI_MISTRAL_MODEL]);
    const json = (await res.json()) as {
      ok: boolean;
      fallbackUsed: boolean;
      modelUsed?: string;
      fallbackModelUsed?: boolean;
      dossier: ReturnType<typeof buildDeterministicDossier>;
    };
    expect(json.ok).toBe(true);
    expect(json.fallbackUsed).toBe(false);
    expect(json.modelUsed).toBe(WORKERS_AI_MISTRAL_MODEL);
    expect(json.fallbackModelUsed).toBe(true);
    expect(json.dossier.mode).toBe('live-ai');
    expect(json.dossier.title).toBe('Lisbon, Kyoto & Montreal: Built for Ordinary Tuesdays');

    // When BOTH primary (timeout) and fallback (503) fail, return HTTP 200 deterministic dossier (never 500/empty)
    const doubleFailCalls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? '{}')) as { model?: string };
        doubleFailCalls.push(String(body.model ?? ''));
        if (doubleFailCalls.length === 1) {
          throw new DOMException('The operation timed out', 'TimeoutError');
        }
        return new Response('service unavailable', { status: 503 });
      }),
    );

    const resFallback = await onRequestPost({
      request: makePostRequest(sample, '198.51.100.42'),
      env: {
        AI_API_KEY: 'cf-test-token',
        AI_API_BASE_URL: 'https://api.cloudflare.com/client/v4/accounts/acct-test/ai/v1',
        AI_MODEL: WORKERS_AI_MISTRAL_MODEL,
        AI_FALLBACK_MODEL: WORKERS_AI_LLAMA_MODEL,
      },
    });
    expect(resFallback.status).toBe(200);
    expect(doubleFailCalls).toEqual([WORKERS_AI_MISTRAL_MODEL, WORKERS_AI_LLAMA_MODEL]);
    const fallbackJson = (await resFallback.json()) as {
      ok: boolean;
      fallbackUsed: boolean;
      dossier: ReturnType<typeof buildDeterministicDossier>;
    };
    expect(fallbackJson.ok).toBe(true);
    expect(fallbackJson.fallbackUsed).toBe(true);
    expect(fallbackJson.dossier.mode).toBe('deterministic-editorial');
    expect(fallbackJson.dossier.cityChapters).toHaveLength(3);
  });
});

describe('AiRelocationDossierPanel SSR & $19 conversion bridge compliance', () => {
  it('renders Horizon #01 full preview, 1 warning hook, Q1 timing, $19 bridge, and blocks free PDF cannibalization', () => {
    const html = renderToStaticMarkup(
      createElement(AiRelocationDossierPanel, {
        payload: makeSamplePayload(),
        contextLabel: 'Specimen Archive · Demo',
        onSecondaryAction: () => undefined,
        onFreeExit: () => undefined,
      }),
    );

    // Free PDF cannibalization removed
    expect(html).not.toContain('Print / Save PDF');
    expect(html).not.toContain('Expand all 3 cities');
    expect(html).toContain('Copy #01 city summary');

    // Horizon #01 full triptych + #02/#03 contrast cards
    expect(html).toContain('Lisbon');
    expect(html).toContain('Kyoto');
    expect(html).toContain('Montreal');
    expect(html).toContain('Career &amp; public calling');
    expect(html).toContain('Love &amp; belonging');
    expect(html).toContain('Wealth &amp; daily rhythm');
    expect(html).toContain('Full Career, Love, Wealth &amp; scout plan in 20-City Monograph');

    // 1 warning hook + Q1 timing preview + Zero-PII badge
    expect(html).toContain('Zurich');
    expect(html).toContain('Months 1–3');
    expect(html).toContain('12-month relocation timing preview');
    expect(html).toContain('Zero-PII synthesis');

    // $19 conversion bridge & HLO-1004 compliance
    expect(html).toContain('Beyond Your Top 3: Unlock Your Full 20-City Print-Ready PDF Monograph');
    expect(html).toContain('One-time $19 USD before tax');
    expect(html).toContain('optional +$7 Birthday Edition unchecked by default');
    expect(html).toContain('No subscription');
    expect(html).toContain('Review Personal Monograph — $19 once');
    expect(html).toContain('Keep comparing cities on the free 3D globe');
    expect(html).toContain('17 clock-sensitive destinations');
    expect(html).not.toMatch(/14[\s-]day/i);

    const lower = html.toLowerCase();
    for (const banned of BANNED_DOSSIER_TERMS) {
      expect(lower).not.toContain(banned);
    }
  });

  it('supports price-neutral SSR mode for SampleReportPage while keeping anti-cannibalization and value-gap bridge', () => {
    const html = renderToStaticMarkup(
      createElement(AiRelocationDossierPanel, {
        payload: makeSamplePayload(),
        contextLabel: 'Specimen Archive · Demo',
        pricingMode: 'price-neutral',
        onSecondaryAction: () => undefined,
        onFreeExit: () => undefined,
      }),
    );

    expect(html).not.toContain('Print / Save PDF');
    expect(html).not.toContain('Expand all 3 cities');
    expect(html).not.toMatch(/\$\d/);
    expect(html).toContain('Beyond Your Top 3: Unlock Your Full 20-City Print-Ready PDF Monograph');
    expect(html).toContain('17 clock-sensitive destinations');
    expect(html).toContain('Compose My Own Personal Monograph');
    expect(html).not.toMatch(/14[\s-]day/i);
  });
});

describe('Modal focus trap target calculation', () => {
  it('wraps Shift+Tab from first focusable to last and Tab from last to first dynamically', () => {
    interface FakeEl {
      id: string;
    }
    const closeBtn: FakeEl = { id: 'close' };
    const careerBtn: FakeEl = { id: 'career' };
    const detailsSummary: FakeEl = { id: 'summary' };
    const monographBtn: FakeEl = { id: 'monograph' };
    const outsideBtn: FakeEl = { id: 'read-chapter-1-free' };
    const insideSet = new Set<FakeEl>([closeBtn, careerBtn, detailsSummary, monographBtn]);
    const container: FakeEl & { contains: (node: FakeEl | null) => boolean } = {
      id: 'dialog',
      contains: (node) => node != null && insideSet.has(node),
    };

    const focusables = [closeBtn, careerBtn, detailsSummary, monographBtn];

    // Shift+Tab on Close wraps to last focusable inside dialog (never escapes to Read Chapter 1 Free)
    expect(computeNextFocusTarget(focusables, closeBtn, container, true)).toBe(monographBtn);
    // Forward Tab on last focusable wraps to first focusable (Close)
    expect(computeNextFocusTarget(focusables, monographBtn, container, false)).toBe(closeBtn);
    // Mid-dialog Tab / Shift+Tab defers to native traversal
    expect(computeNextFocusTarget(focusables, careerBtn, container, false)).toBeNull();
    expect(computeNextFocusTarget(focusables, careerBtn, container, true)).toBeNull();
    // If focus ever falls outside the dialog, Tab pulls to first and Shift+Tab pulls to last
    expect(computeNextFocusTarget(focusables, outsideBtn, container, false)).toBe(closeBtn);
    expect(computeNextFocusTarget(focusables, outsideBtn, container, true)).toBe(monographBtn);
    // Dynamic list change (e.g., expanded details or removed secondary action) uses live last item
    expect(computeNextFocusTarget([closeBtn, careerBtn], closeBtn, container, true)).toBe(careerBtn);
    // Empty focusables falls back to container
    expect(computeNextFocusTarget([], outsideBtn, container, false)).toBe(container);
  });
});

describe('Cloudflare Pages Functions deployment artifact isolation', () => {
  it('ensures no file under functions/ imports from src/ (absent from production deploy artifact)', () => {
    const functionsRoot = resolve(__dirname, '..', 'functions');
    const sourceFiles: string[] = [];

    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (/\.(ts|tsx|js|mjs|cjs)$/.test(entry.name)) {
          sourceFiles.push(full);
        }
      }
    };
    walk(functionsRoot);
    expect(sourceFiles.length).toBeGreaterThan(0);

    const forbiddenSrcImport = /(?:from\s+['"][^'"]*\/src\/|import\(\s*['"][^'"]*\/src\/)/;
    for (const file of sourceFiles) {
      const content = readFileSync(file, 'utf8');
      expect(content, `${file} must not import from src/`).not.toMatch(forbiddenSrcImport);
    }
  });
});

describe('Wave 1 Multilingual /api/ai-dossier (es & pt-BR)', () => {
  it('normalizes supported locale codes cleanly and falls back invalid values to en', () => {
    expect(normalizeAiLocale('es')).toBe('es');
    expect(normalizeAiLocale('es-MX')).toBe('es');
    expect(normalizeAiLocale('es_419')).toBe('es');
    expect(normalizeAiLocale('pt')).toBe('pt-BR');
    expect(normalizeAiLocale('pt-BR')).toBe('pt-BR');
    expect(normalizeAiLocale('pt_PT')).toBe('pt-BR');
    expect(normalizeAiLocale('en')).toBe('en');
    expect(normalizeAiLocale('de')).toBe('en');
    expect(normalizeAiLocale(undefined)).toBe('en');
    expect(normalizeAiLocale(123)).toBe('en');

    expect(sanitizeAiDossierInput({ ...makeSamplePayload(), locale: 'pt' })?.locale).toBe('pt-BR');
    expect(sanitizeAiDossierInput({ ...makeSamplePayload(), locale: 'es-419' })?.locale).toBe('es');
    expect(sanitizeAiDossierInput({ ...makeSamplePayload(), locale: 'invalid' })?.locale).toBe('en');
  });

  it('keeps 3 static KV-Cache system prompts (en / es / pt-BR) with native voice rules and English JSON keys', () => {
    expect(SYSTEM_PROMPT_BY_LOCALE.en).toBe(buildAiDossierSystemPrompt('en'));
    expect(SYSTEM_PROMPT_BY_LOCALE.es).toBe(buildAiDossierSystemPrompt('es'));
    expect(SYSTEM_PROMPT_BY_LOCALE['pt-BR']).toBe(buildAiDossierSystemPrompt('pt-BR'));

    expect(SYSTEM_PROMPT_BY_LOCALE.es).toContain('CONCISE WORD BUDGET');
    expect(SYSTEM_PROMPT_BY_LOCALE.es).toContain('Ten presente:');
    expect(SYSTEM_PROMPT_BY_LOCALE.es).toContain('monographBridgeTeaser');
    expect(SYSTEM_PROMPT_BY_LOCALE.es).toContain('NEVER Spain-only "vosotros"');
    expect(SYSTEM_PROMPT_BY_LOCALE.es).not.toContain('Lisbon');

    expect(SYSTEM_PROMPT_BY_LOCALE['pt-BR']).toContain('CONCISE WORD BUDGET');
    expect(SYSTEM_PROMPT_BY_LOCALE['pt-BR']).toContain('Fique atento(a):');
    expect(SYSTEM_PROMPT_BY_LOCALE['pt-BR']).toContain('monographBridgeTeaser');
    expect(SYSTEM_PROMPT_BY_LOCALE['pt-BR']).toContain('mapa astral');
    expect(SYSTEM_PROMPT_BY_LOCALE['pt-BR']).not.toContain('Lisbon');
  });

  it.each(['es', 'pt-BR'] as const)(
    'generates complete, zero-English-leakage deterministic dossiers across all 12 planets for %s',
    (locale: Exclude<AiDossierLocale, 'en'>) => {
      const watchPrefix = WATCH_OUT_PREFIX_BY_LOCALE[locale];
      for (const planet of ALL_PLANETS) {
        const payload: SanitizedAiDossierInput = {
          ...makeSamplePayload(),
          locale,
          signature: { dominantPlanet: planet, dominantAngle: 'MC', primaryCorridor: 'Western Europe' },
        };
        payload.topCities[0].leadLine = { planet, angle: 'MC', distanceKm: 42, orbPercent: 95 };

        const d = buildDeterministicDossier(payload, '2027-01-02T00:00:00.000Z');
        expect(d.locale).toBe(locale);
        expect(d.mode).toBe('deterministic-editorial');
        expect(d.cityChapters).toHaveLength(3);
        expect(d.cityChapters[0].watchOut.startsWith(watchPrefix)).toBe(true);
        expect(d.twelveMonthTimeline).toHaveLength(4);
        expect(d.twelveMonthTimeline[0].quarterLabel).toBe('Meses 1–3');
        expect(d.monographBridgeTeaser.city4To20Hook).toContain('17');

        // Zero English leakage across all narrative fields
        const properNouns = [
          ...payload.topCities.flatMap((c) => [c.name, c.country]),
          ...payload.warningCities.flatMap((w) => [w.name, w.country]),
        ];
        const fieldsToCheck = [
          d.title,
          d.subtitle,
          d.emotionalOpening,
          d.threeCityArc,
          d.cityChapters[0].emotionalAtmosphere,
          d.cityChapters[0].careerNarrative,
          d.cityChapters[0].loveNarrative,
          d.cityChapters[0].wealthNarrative,
          d.cityChapters[0].watchOut,
          d.cityChapters[0].firstStepRitual,
          d.warningLinesBrief.headline,
          d.warningLinesBrief.summary,
          d.monographBridgeTeaser.city4To20Hook,
          d.monographBridgeTeaser.timingCliffhanger,
          d.closingNote,
        ];
        for (const field of fieldsToCheck) {
          expect(hasEnglishLeakage(field, locale, properNouns), `${locale}/${planet}: ${field}`).toBe(false);
        }

        // Zero 6-gram overlap between emotionalOpening and cityChapters[0].emotionalAtmosphere
        const openGrams = getWordNgrams(d.emotionalOpening, 6);
        const cityGrams = getWordNgrams(d.cityChapters[0].emotionalAtmosphere, 6);
        const overlaps = [...openGrams].filter((g) => cityGrams.has(g));
        expect(overlaps, `${locale}/${planet} 6-gram overlap`).toEqual([]);

        // Passes strict output validator cleanly
        expect(
          validateAiDossierOutput(d, payload, 'Validator Check', '2027-01-02T00:00:00.000Z'),
          `${locale}/${planet} failed validator`,
        ).not.toBeNull();
      }
    },
  );

  it('rejects English leakage, vosotros, fatalism redlines, translation-ese, and PII in es/pt-BR LLM output', () => {
    const esSample: SanitizedAiDossierInput = { ...makeSamplePayload(), locale: 'es' };
    const esBadCases = [
      'Hold gently: Keep one calm afternoon each week.',
      'Your city feels lighter across ordinary mornings without the usual tension.',
      'Comparad vuestro mapa natal con estas ciudades hoy mismo.',
      'Esta línea anuncia un divorcio garantizado y diagnóstico médico.',
      'Prepárate para sumergirse en el tapiz de tu destino garantizado.',
      'Llama a Jordan al 202-555-0199 para más datos.',
    ];
    for (const bad of esBadCases) {
      const candidate = buildDeterministicDossier(esSample, '2027-01-02T00:00:00.000Z');
      candidate.cityChapters[0].emotionalAtmosphere = bad;
      expect(validateAiDossierOutput(candidate, esSample, 'Síntesis Editorial IA'), bad).toBeNull();
    }

    const ptSample: SanitizedAiDossierInput = { ...makeSamplePayload(), locale: 'pt-BR' };
    const ptBadCases = [
      'Hold gently: Protect quiet evenings after busy weekdays.',
      'This destination feels calmer across ordinary weeks while your focus grows.',
      'Essa linha traz divórcio garantido e consultoria financeira imediata.',
      'Prepare-se para mergulhar na tapeçaria e desbloquear o poder da alma gêmea garantida.',
      'Envie e-mail para private@example.com ainda hoje.',
    ];
    for (const bad of ptBadCases) {
      const candidate = buildDeterministicDossier(ptSample, '2027-01-02T00:00:00.000Z');
      candidate.cityChapters[0].emotionalAtmosphere = bad;
      expect(validateAiDossierOutput(candidate, ptSample, 'Síntese Editorial IA'), bad).toBeNull();
    }
  });

  it('handles POST /api/ai-dossier with locale=es and locale=pt (normalized to pt-BR), live AI failover, and zero English fallback', async () => {
    // 1. No API key configured -> immediate native pt-BR deterministic response
    const resDetPt = await onRequestPost({
      request: makePostRequest({ ...makeSamplePayload(), locale: 'pt' }, '198.51.100.61'),
      env: {},
    });
    expect(resDetPt.status).toBe(200);
    const jsonDetPt = (await resDetPt.json()) as {
      ok: boolean;
      locale: AiDossierLocale;
      fallbackUsed: boolean;
      dossier: ReturnType<typeof buildDeterministicDossier>;
    };
    expect(jsonDetPt.ok).toBe(true);
    expect(jsonDetPt.locale).toBe('pt-BR');
    expect(jsonDetPt.dossier.locale).toBe('pt-BR');
    expect(jsonDetPt.dossier.cityChapters[0].watchOut.startsWith('Fique atento(a):')).toBe(true);
    expect(jsonDetPt.dossier.closingNote).toContain('reflexão simbólica');

    // 2. Upstream primary returns English leakage for locale=es -> auto-failover to backup Mistral model returning clean Spanish
    const esSample: SanitizedAiDossierInput = { ...makeSamplePayload(), locale: 'es' };
    const cleanEsMistral = buildDeterministicDossier(esSample, '2027-01-02T00:00:00.000Z');
    cleanEsMistral.title = 'Lisbon, Kyoto y Montreal: tus tres horizontes reales';
    const leakedEnPrimary = buildDeterministicDossier(makeSamplePayload(), '2027-01-02T00:00:00.000Z');

    const sentPrompts: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? '{}')) as {
          messages?: Array<{ role: string; content: string }>;
        };
        sentPrompts.push(body.messages?.[0]?.content ?? '');
        const candidate = sentPrompts.length === 1 ? leakedEnPrimary : cleanEsMistral;
        return new Response(
          JSON.stringify({ choices: [{ message: { content: JSON.stringify(candidate) } }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const resFailoverEs = await onRequestPost({
      request: makePostRequest(esSample, '198.51.100.62'),
      env: {
        AI_API_KEY: 'cf-test-token',
        AI_API_BASE_URL: 'https://api.cloudflare.com/client/v4/accounts/acct-test/ai/v1',
        AI_MODEL: WORKERS_AI_LLAMA_MODEL,
        AI_FALLBACK_MODEL: WORKERS_AI_MISTRAL_MODEL,
      },
    });
    expect(resFailoverEs.status).toBe(200);
    expect(sentPrompts).toHaveLength(2);
    expect(sentPrompts[0]).toBe(SYSTEM_PROMPT_BY_LOCALE.es);
    expect(sentPrompts[1]).toBe(SYSTEM_PROMPT_BY_LOCALE.es);
    const jsonFailoverEs = (await resFailoverEs.json()) as {
      ok: boolean;
      locale: AiDossierLocale;
      fallbackUsed: boolean;
      fallbackModelUsed?: boolean;
      dossier: ReturnType<typeof buildDeterministicDossier>;
    };
    expect(jsonFailoverEs.ok).toBe(true);
    expect(jsonFailoverEs.locale).toBe('es');
    expect(jsonFailoverEs.fallbackUsed).toBe(false);
    expect(jsonFailoverEs.fallbackModelUsed).toBe(true);
    expect(jsonFailoverEs.dossier.mode).toBe('live-ai');
    expect(jsonFailoverEs.dossier.title).toBe('Lisbon, Kyoto y Montreal: tus tres horizontes reales');

    // 3. Both models fail for locale=es -> native Spanish deterministic fallback (zero English)
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('upstream error', { status: 503 })),
    );
    const resBothDownEs = await onRequestPost({
      request: makePostRequest(esSample, '198.51.100.63'),
      env: {
        AI_API_KEY: 'cf-test-token',
        AI_API_BASE_URL: 'https://api.cloudflare.com/client/v4/accounts/acct-test/ai/v1',
        AI_MODEL: WORKERS_AI_MISTRAL_MODEL,
        AI_FALLBACK_MODEL: WORKERS_AI_LLAMA_MODEL,
      },
    });
    expect(resBothDownEs.status).toBe(200);
    const jsonBothDownEs = (await resBothDownEs.json()) as {
      ok: boolean;
      locale: AiDossierLocale;
      fallbackUsed: boolean;
      dossier: ReturnType<typeof buildDeterministicDossier>;
    };
    expect(jsonBothDownEs.locale).toBe('es');
    expect(jsonBothDownEs.fallbackUsed).toBe(true);
    expect(jsonBothDownEs.dossier.mode).toBe('deterministic-editorial');
    expect(jsonBothDownEs.dossier.cityChapters[0].watchOut.startsWith('Ten presente:')).toBe(true);
    expect(jsonBothDownEs.dossier.closingNote).toContain('reflexión simbólica');
  });

  it('renders AiRelocationDossierPanel natively in es and pt-BR with localized controls and $19 bridge', () => {
    const htmlEs = renderToStaticMarkup(
      createElement(AiRelocationDossierPanel, {
        payload: { ...makeSamplePayload(), locale: 'es' },
        locale: 'es',
        contextLabel: 'Muestra · Ciudad de México',
      }),
    );
    expect(htmlEs).toContain('lang="es"');
    expect(htmlEs).toContain('Síntesis cero PII');
    expect(htmlEs).toContain('Generar lectura IA en español');
    expect(htmlEs).toContain('Carrera y vocación pública');
    expect(htmlEs).toContain('Pago único de US$19 antes de impuestos');
    expect(htmlEs).toContain('Ten presente:');
    expect(htmlEs).not.toContain('Compose live AI reading');
    expect(htmlEs).not.toContain('Print / Save PDF');

    const htmlPt = renderToStaticMarkup(
      createElement(AiRelocationDossierPanel, {
        payload: { ...makeSamplePayload(), locale: 'pt-BR' },
        locale: 'pt-BR',
        contextLabel: 'Exemplo · São Paulo',
      }),
    );
    expect(htmlPt).toContain('lang="pt-BR"');
    expect(htmlPt).toContain('Síntese zero PII');
    expect(htmlPt).toContain('Gerar leitura IA em português');
    expect(htmlPt).toContain('Carreira e vocação pública');
    expect(htmlPt).toContain('Pagamento único de US$ 19 antes de impostos');
    expect(htmlPt).toContain('Fique atento(a):');
    expect(htmlPt).not.toContain('Compose live AI reading');
    expect(htmlPt).not.toContain('Print / Save PDF');
  });
});
