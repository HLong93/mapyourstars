import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import robotsParser from 'robots-parser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequest, onRequestPost, sanitizeSummary, type EmailLeadDatabase } from '../functions/api/email-report';
import { EmailSummaryCard } from '../src/components/EmailSummaryCard';
import type { Angle, Planet } from '../src/engine/types';

function makeDb() {
  const statements: string[] = [];
  const binds: Array<Array<string | number>> = [];
  const db: EmailLeadDatabase = {
    prepare: vi.fn((sql: string) => {
      statements.push(sql);
      return {
        run: vi.fn(async () => ({ success: true, meta: { changes: 1 } })),
        bind: vi.fn((...values: Array<string | number>) => {
          binds.push(values);
          return {
            run: vi.fn(async () => ({ success: true, meta: { changes: 1 } })),
          };
        }),
      };
    }),
  };
  return { db, statements, binds };
}

function makePostRequest(body: unknown, ip = '203.0.113.10') {
  return new Request('https://mapyourstars.com/api/email-report', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://mapyourstars.com',
      'cf-connecting-ip': ip,
    },
    body: JSON.stringify(body),
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('MapYourStars AI crawler robots.txt & IndexNow key', () => {
  it('explicitly allows all required AI search crawlers while keeping private exclusions and sitemap', () => {
    const robotsTxt = readFileSync(resolve(process.cwd(), 'public/robots.txt'), 'utf8');
    const robots = robotsParser('https://mapyourstars.com/robots.txt', robotsTxt);
    expect(robots.getSitemaps()).toEqual(['https://mapyourstars.com/sitemap.xml']);

    const aiAgents = [
      'OAI-SearchBot',
      'ChatGPT-User',
      'PerplexityBot',
      'Perplexity-User',
      'Claude-SearchBot',
      'Claude-User',
    ];
    for (const agent of aiAgents) {
      expect(robotsTxt).toContain(`User-agent: ${agent}`);
      expect(robots.isAllowed('https://mapyourstars.com/', agent)).toBe(true);
      expect(robots.isAllowed('https://mapyourstars.com/lines/', agent)).toBe(true);
      expect(robots.isAllowed('https://mapyourstars.com/api/email-report', agent)).toBe(false);
      expect(robots.isAllowed('https://mapyourstars.com/my-map/', agent)).toBe(false);
      expect(robots.isAllowed('https://mapyourstars.com/?birthdate=1990-01-01', agent)).toBe(false);
    }
  });

  it('ships the exact IndexNow verification key file', () => {
    const key = readFileSync(
      resolve(process.cwd(), 'public/2f6c8a0e4b9d1735a8e2c4f0b6d9317a.txt'),
      'utf8',
    );
    expect(key).toBe('2f6c8a0e4b9d1735a8e2c4f0b6d9317a');
  });
});

describe('POST /api/email-report Cloudflare Pages Function', () => {
  it('returns 405 for non-POST methods', () => {
    const res = onRequest();
    expect(res.status).toBe(405);
    expect(res.headers.get('Allow')).toBe('POST');
  });

  it('validates email format and returns 400 on invalid addresses', async () => {
    const res = await onRequestPost({
      request: makePostRequest({ email: 'not-an-email', summary: {} }, '203.0.113.11'),
      env: {},
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ ok: false, error: 'invalid_email' });
  });

  it('silently returns 200 without saving or sending when honeypot website is filled', async () => {
    const { db, statements } = makeDb();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const res = await onRequestPost({
      request: makePostRequest(
        { email: 'bot@example.com', website: 'https://spam.example', marketing_opt_in: true },
        '203.0.113.12',
      ),
      env: { DB: db, RESEND_API_KEY: 're_test_key' },
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, delivered: false, saved: false });
    expect(statements).toHaveLength(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns 503 delivery_unavailable when both DB and Resend bindings are unset', async () => {
    const res = await onRequestPost({
      request: makePostRequest(
        {
          email: 'reader@example.com',
          marketing_opt_in: false,
          summary: { dominantLine: 'Venus MC', topCities: [{ name: 'Lisbon', country: 'Portugal', score: 86 }] },
        },
        '203.0.113.13',
      ),
      env: {},
    });
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({
      ok: false,
      delivered: false,
      saved: false,
      error: 'delivery_unavailable',
    });
  });

  it('lazily creates email_leads in D1, strips raw birth PII, and dispatches via Resend when bound', async () => {
    const { db, statements, binds } = makeDb();
    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
      async () => new Response(JSON.stringify({ id: 'msg_1' }), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await onRequestPost({
      request: makePostRequest(
        {
          email: 'Explorer@Example.com',
          marketing_opt_in: true,
          birthDate: '1991-05-14',
          birthTime: '08:30',
          summary: {
            focus: 'Love',
            dominantLine: 'Venus DSC',
            primaryCorridor: 'Western Europe',
            selectedLines: ['Venus DSC', 'Jupiter MC'],
            topCities: [{ name: 'Lisbon', country: 'Portugal', score: 88, line: 'Venus DSC' }],
            birthDate: '1991-05-14',
            dob: '1991-05-14',
            birthPlace: 'Atchison, KS',
            name: 'Private Person',
            headline: 'Born 1991-05-14 at 08:30',
          },
        },
        '203.0.113.14',
      ),
      env: { DB: db, RESEND_API_KEY: 're_live_mock' },
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, delivered: true, saved: true });
    expect(statements[0]).toContain('CREATE TABLE IF NOT EXISTS email_leads');
    expect(statements[1]).toContain('INSERT INTO email_leads');

    const [id, email, site, optIn, summaryJson] = binds[0];
    expect(String(id)).toMatch(/^lead_[0-9a-f]{16}$/);
    expect(email).toBe('explorer@example.com');
    expect(site).toBe('mapyourstars');
    expect(optIn).toBe(1);
    expect(String(summaryJson)).not.toContain('1991-05-14');
    expect(String(summaryJson)).not.toContain('08:30');
    expect(String(summaryJson)).not.toContain('Atchison');
    expect(String(summaryJson)).not.toContain('Private Person');
    expect(JSON.parse(String(summaryJson))).toEqual({
      focus: 'Love',
      dominantLine: 'Venus DSC',
      primaryCorridor: 'Western Europe',
      selectedLines: ['Venus DSC', 'Jupiter MC'],
      topCities: [{ name: 'Lisbon', country: 'Portugal', score: 88, line: 'Venus DSC' }],
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [sentUrl, sentInit] = fetchMock.mock.calls[0];
    expect(sentUrl).toBe('https://api.resend.com/emails');
    const sentPayload = JSON.parse(String(sentInit?.body));
    expect(sentPayload.to).toEqual(['explorer@example.com']);
    expect(sentPayload.html).toContain('Lisbon');
    expect(sentPayload.html).not.toContain('1991-05-14');
  });

  it('sanitizeSummary strips unknown PII properties and date/time strings', () => {
    const clean = sanitizeSummary({
      focus: 'Career',
      dominantLine: 'Sun MC',
      birthDate: '1989-12-13',
      birthTime: '05:17',
      lat: 40.3,
      lon: -75.9,
      headline: 'Solar Meridian',
    });
    expect(clean).toEqual({ focus: 'Career', dominantLine: 'Sun MC', headline: 'Solar Meridian' });
  });
});

describe('src/lib/telemetry.ts optional GA4 + PostHog helper', () => {
  function stubBrowser(pathname = '/') {
    const gtag = vi.fn();
    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
      async () => new Response(null, { status: 200 }),
    );
    vi.stubGlobal('window', { gtag, addEventListener: vi.fn() });
    vi.stubGlobal('location', { pathname, hash: '' });
    vi.stubGlobal('navigator', { doNotTrack: '0', globalPrivacyControl: false });
    vi.stubGlobal('fetch', fetchMock);
    return { gtag, fetchMock };
  }

  it('forwards sanitized events to GA4 with zero PostHog network overhead when VITE_POSTHOG_KEY is unset', async () => {
    const { gtag, fetchMock } = stubBrowser('/');
    vi.stubEnv('VITE_POSTHOG_KEY', '');
    const { trackTelemetryEvent, reportClientError } = await import('../src/lib/telemetry');

    trackTelemetryEvent('email_summary_submit', {
      focus: 'Love',
      email: 'secret@example.com',
      birthDate: '1990-01-01',
      highlights_count: 3,
    });
    expect(gtag).toHaveBeenCalledWith('event', 'email_summary_submit', {
      focus: 'Love',
      highlights_count: 3,
    });
    expect(fetchMock).not.toHaveBeenCalled();

    reportClientError(new Error('Failed for user@example.com born 1990-01-01'), 'atlas');
    expect(gtag).toHaveBeenLastCalledWith('event', 'client_error', {
      error_type: 'Error',
      error_message: 'Failed for [redacted] born [redacted]',
      context: 'atlas',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends lightweight capture payload to PostHog when VITE_POSTHOG_KEY is configured', async () => {
    const { fetchMock } = stubBrowser('/');
    vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test_key_123');
    vi.stubEnv('VITE_POSTHOG_HOST', 'https://us.i.posthog.com');
    const { trackTelemetryEvent } = await import('../src/lib/telemetry');

    trackTelemetryEvent('email_summary_success', { delivered: true, opt_in: false });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [captureUrl, captureInit] = fetchMock.mock.calls[0];
    expect(captureUrl).toBe('https://us.i.posthog.com/capture/');
    const body = JSON.parse(String(captureInit?.body));
    expect(body.api_key).toBe('phc_test_key_123');
    expect(body.event).toBe('email_summary_success');
    expect(body.properties).toMatchObject({ delivered: true, opt_in: false, path: '/' });
  });

  it('respects GPC and scoped no-telemetry routes', async () => {
    const { gtag, fetchMock } = stubBrowser('/sample-report');
    vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test_key_123');
    const { trackTelemetryEvent } = await import('../src/lib/telemetry');
    trackTelemetryEvent('email_summary_submit', { focus: 'Overall' });
    expect(gtag).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('EmailSummaryCard SSR rendering & opt-in compliance', () => {
  it('renders unchecked opt-in checkbox with required copy, hidden honeypot, and zero PII', () => {
    const html = renderToStaticMarkup(
      createElement(EmailSummaryCard, {
        focusDim: 'Overall',
        chartSignature: {
          dominantPlanet: 'Venus',
          dominantAngle: 'MC',
          primaryCorridor: 'Western Europe',
          headline: 'Harmonic Zenith Atlas',
          subline: 'Warmth and creative visibility.',
          powerCityCount: 5,
          cautionCityCount: 2,
          paranCount: 12,
        },
        topCities: [],
        visiblePlanets: new Set<Planet>(['Venus', 'Jupiter']),
        visibleAngles: new Set<Angle>(['MC', 'ASC']),
      }),
    );

    expect(html).toContain('type="email"');
    expect(html).toContain('name="website"');
    expect(html).toContain('Send me occasional astrocartography guides &amp; new line features (unsubscribe anytime)');
    expect(html).not.toMatch(/type="checkbox"[^>]*checked/);
  });
});
