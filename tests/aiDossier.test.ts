import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequest, onRequestPost, resolveAiProvider } from '../functions/api/ai-dossier';
import {
  BANNED_DOSSIER_TERMS,
  buildDeterministicDossier,
  buildSafeDossierPayload,
  sanitizeAiDossierInput,
  validateAiDossierOutput,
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
import type { CityLocation } from '../src/engine/types';
import rawCities from '../src/data/relocationCities.json';

const ALL_CITIES = rawCities as CityLocation[];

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
        climate: 'Mild Mediterranean',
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
        climate: 'Four temperate seasons',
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

function makePostRequest(body: unknown, ip = '198.51.100.10', origin = 'https://mapyourstars.com') {
  return new Request('https://mapyourstars.com/api/ai-dossier', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
      'cf-connecting-ip': ip,
    },
    body: JSON.stringify(body),
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Zero-PII AI Relocation Dossier sanitizer & engine bridge', () => {
  it('strips raw birth dates, times, birthplaces, coordinates, emails, and unknown fields', () => {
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
    expect(payload.topCities[0].relocatedAscSign).toBeTruthy();
    expect(payload.warningCities.length).toBeGreaterThanOrEqual(1);
  });

  it('produces complete, compliance-clean deterministic 3-city dossiers', () => {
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

    const text = JSON.stringify(dossier).toLowerCase();
    for (const banned of BANNED_DOSSIER_TERMS) {
      expect(text).not.toContain(banned);
    }
    expect(text).not.toMatch(/\$\d/);
  });
});

describe('POST /api/ai-dossier Cloudflare Pages Function', () => {
  it('returns 405 with no-store and noindex headers on non-POST requests', () => {
    const res = onRequest();
    expect(res.status).toBe(405);
    expect(res.headers.get('Allow')).toBe('POST');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
  });

  it('rejects cross-origin requests with 403 and invalid payloads with 400', async () => {
    const badOrigin = await onRequestPost({
      request: makePostRequest(makeSamplePayload(), '198.51.100.11', 'https://evil.example'),
      env: {},
    });
    expect(badOrigin.status).toBe(403);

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

    const json = (await res.json()) as {
      ok: boolean;
      fallbackUsed: boolean;
      dossier: ReturnType<typeof buildDeterministicDossier>;
    };
    expect(json.ok).toBe(true);
    expect(json.fallbackUsed).toBe(false);
    expect(json.dossier.mode).toBe('live-ai');
    expect(json.dossier.title).toBe('Lisbon, Kyoto & Montreal: A Quiet Return to Yourself');
  });

  it('gracefully falls back to deterministic editorial edition if upstream returns banned terms or fails', async () => {
    const sample = makeSamplePayload();
    const tainted = buildDeterministicDossier(sample);
    tainted.title = 'Psychic Fortune-Telling Guaranteed Results';
    expect(validateAiDossierOutput(tainted, sample, 'Editorial AI Synthesis')).toBeNull();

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
});

describe('AiRelocationDossierPanel SSR & price-neutral compliance', () => {
  it('renders 3-city narratives, warning lines, 12-month cadence, and zero dollar amounts in SSR HTML', () => {
    const html = renderToStaticMarkup(
      createElement(AiRelocationDossierPanel, {
        payload: makeSamplePayload(),
        contextLabel: 'Specimen Archive · Demo',
      }),
    );

    expect(html).toContain('Lisbon');
    expect(html).toContain('Kyoto');
    expect(html).toContain('Montreal');
    expect(html).toContain('Career &amp; public calling');
    expect(html).toContain('Love &amp; belonging');
    expect(html).toContain('Wealth &amp; daily rhythm');
    expect(html).toContain('Zurich');
    expect(html).toContain('12-month relocation timing cadence');
    expect(html).toContain('Zero-PII synthesis');
    expect(html).not.toMatch(/\$\d/);

    const lower = html.toLowerCase();
    for (const banned of BANNED_DOSSIER_TERMS) {
      expect(lower).not.toContain(banned);
    }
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
