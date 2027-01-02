import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequest, onRequestPost as eventsPost, type EventsDatabase } from '../functions/api/events';
import { onRequestPost as siteEventsPost } from '../functions/api/_site/events';
import {
  EXIT_SURVEY_REASONS,
  PRICING_MICROSCOPE_EVENTS,
  PRICING_SKUS,
} from '../functions/_lib/pricing-microscope';
import { PricingExitSurvey } from '../src/components/PricingExitSurvey';
import {
  EXIT_SURVEY_MIN_DWELL_MS,
  EXIT_SURVEY_OPTIONS,
  PRICING_EVENTS_ENDPOINT,
  PRICING_EXIT_SURVEY_STORAGE_KEY,
  buildPricingMicroscopePayload,
  createExitSurveyController,
  emitPricingMicroscope,
  shouldTriggerMobileUpwardExit,
  type StorageLike,
} from '../src/lib/pricingMicroscope';
// @ts-expect-error Plain ESM billing module without .d.ts
import { prices as catalogPrices, landing as catalogLanding, site as catalogSite } from '../billing/catalog.mjs';
// @ts-expect-error Plain ESM billing sign-in renderer without .d.ts
import { render as renderSignInPage } from '../billing/sign-in.mjs';

function makeDb() {
  const rows: string[][] = [];
  const db: EventsDatabase = {
    prepare: vi.fn(() => ({
      bind: vi.fn((...values: string[]) => ({
        run: vi.fn(async () => {
          rows.push(values);
          return { success: true, meta: { changes: 1 } };
        }),
      })),
    })),
  };
  return { db, rows };
}

function makeRequest(
  url: string,
  body: unknown,
  extraHeaders: Record<string, string> = {},
  ip = '203.0.113.80',
) {
  return new Request(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://mapyourstars.com',
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Safari/605.1.15',
      'cf-connecting-ip': ip,
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  });
}

function makeMemoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => (data.has(key) ? data.get(key)! : null),
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('HLO-1442 server-side /api/events & /api/_site/events 6-event whitelist and zero-PII enforcement', () => {
  it('accepts all 6 standard pricing microscope events into D1 shipsite_events with empty sid', async () => {
    const { db, rows } = makeDb();

    const cases: Array<{ name: string; path: string; props: Record<string, unknown> }> = [
      { name: 'pricing_view', path: '/pricing/', props: { sku: 'personal', surface: 'pricing_page', source: 'pricing_page' } },
      { name: 'sample_open', path: '/pricing/', props: { sku: 'personal', surface: 'pricing_page', source: 'sample_cta' } },
      { name: 'checkout_click', path: '/pricing/', props: { sku: 'couples_birthday', surface: 'pricing_page', source: 'pricing_page' } },
      { name: 'auth_wall_hit', path: '/api/pay/account', props: { sku: 'personal', surface: 'account_checkout', reason: 'sign_in_prompt' } },
      { name: 'waffo_redirect', path: '/api/pay/account', props: { sku: 'circle', surface: 'account_checkout', provider: 'waffo' } },
      { name: 'pricing_exit_survey', path: '/pricing/', props: { sku: 'personal', surface: 'pricing_page', source: 'pricing_exit_bubble', reason: 'too_expensive' } },
    ];

    expect(PRICING_MICROSCOPE_EVENTS.size).toBe(6);

    for (let i = 0; i < cases.length; i++) {
      const item = cases[i];
      const res = await eventsPost({
        request: makeRequest('https://mapyourstars.com/api/events', item, {}, `203.0.113.${90 + i}`),
        env: { DB: db, SHIPSITE_VERSION_ID: 'ver_mys_hlo1442' },
      });
      expect(res.status, item.name).toBe(204);
      expect(res.headers.get('Cache-Control')).toBe('no-store');
      expect(res.headers.get('X-Robots-Tag')).toBe('noindex');
    }

    expect(rows).toHaveLength(6);
    for (let i = 0; i < cases.length; i++) {
      const [id, name, path, propsJson, occurredAt, sid] = rows[i];
      expect(id).toMatch(/^evt_[0-9a-f]{16}$/);
      expect(name).toBe(cases[i].name);
      expect(path).toBe(cases[i].path);
      expect(occurredAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(sid).toBe('');
      const parsed = JSON.parse(propsJson);
      expect(parsed.site_version_id).toBe('ver_mys_hlo1442');
      expect(parsed.probe).toBeUndefined();
    }
  });

  it('auto-tags probe=1 for QA headers, headless/bot User-Agent, props.probe, and preview env', async () => {
    const { db, rows } = makeDb();

    const probeCases: Array<{ label: string; headers?: Record<string, string>; props?: Record<string, unknown>; env?: Record<string, string> }> = [
      { label: 'x-shipsite-probe header', headers: { 'x-shipsite-probe': '1' } },
      { label: 'x-shipsite-qa-visit header', headers: { 'x-shipsite-qa-visit': 'qa-run-1' } },
      { label: 'HeadlessChrome UA', headers: { 'User-Agent': 'Mozilla/5.0 HeadlessChrome/132.0.0.0 Safari/537.36' } },
      { label: 'Playwright UA', headers: { 'User-Agent': 'Playwright/1.50' } },
      { label: 'curl UA', headers: { 'User-Agent': 'curl/8.7.1' } },
      { label: 'client probe=1', props: { probe: 1 } },
      { label: 'preview env', env: { SHIPSITE_ENVIRONMENT: 'preview' } },
    ];

    for (let i = 0; i < probeCases.length; i++) {
      const c = probeCases[i];
      const res = await eventsPost({
        request: makeRequest(
          'https://mapyourstars.com/api/events',
          { name: 'pricing_view', path: '/pricing/', props: { surface: 'pricing_page', ...(c.props ?? {}) } },
          c.headers ?? {},
          `198.51.100.${10 + i}`,
        ),
        env: { DB: db, ...(c.env ?? {}) },
      });
      expect(res.status, c.label).toBe(204);
      const savedProps = JSON.parse(rows[i][3]);
      expect(savedProps.probe, c.label).toBe(1);
    }
  });

  it('accepts all 5 valid exit survey reasons and rejects illegal/missing reasons on both /api/events and /api/_site/events', async () => {
    const { db, rows } = makeDb();

    // All 5 allowed enum values succeed
    const validReasons = Array.from(EXIT_SURVEY_REASONS);
    expect(validReasons).toEqual([
      'too_expensive',
      'want_sample',
      'no_google_login',
      'one_time_only',
      'just_browsing',
    ]);

    for (let i = 0; i < validReasons.length; i++) {
      const res = await eventsPost({
        request: makeRequest(
          'https://mapyourstars.com/api/events',
          { name: 'pricing_exit_survey', path: '/pricing/', props: { reason: validReasons[i], surface: 'pricing_page' } },
          {},
          `198.51.100.${40 + i}`,
        ),
        env: { DB: db },
      });
      expect(res.status, validReasons[i]).toBe(204);
    }
    expect(rows).toHaveLength(5);

    // Illegal reasons rejected with 400 invalid_reason on BOTH endpoints, zero D1 inserts
    const badReasons = [undefined, '', 'free text comment', 'alice@example.com', 'too_cheap', 123, 'DROP TABLE'];
    for (let i = 0; i < badReasons.length; i++) {
      const payload = {
        name: 'pricing_exit_survey',
        path: '/pricing/',
        props: badReasons[i] === undefined ? { surface: 'pricing_page' } : { reason: badReasons[i] },
      };

      const res1 = await eventsPost({
        request: makeRequest('https://mapyourstars.com/api/events', payload, {}, `198.51.100.${70 + i}`),
        env: { DB: db },
      });
      expect(res1.status, `api/events bad reason ${String(badReasons[i])}`).toBe(400);
      expect(await res1.json()).toEqual({ error: 'invalid_reason' });

      const res2 = await siteEventsPost({
        request: makeRequest('https://mapyourstars.com/api/_site/events', payload, {}, `198.51.100.${90 + i}`),
        env: { DB: db },
      });
      expect(res2.status, `api/_site/events bad reason ${String(badReasons[i])}`).toBe(400);
      expect(await res2.json()).toEqual({ error: 'invalid_reason' });
    }
    expect(rows).toHaveLength(5);
  });

  it('rejects non-whitelisted event names, illegal SKUs, non-POST, DNT/GPC, and strips all PII fields', async () => {
    const { db, rows } = makeDb();

    // Non-POST -> 405
    const methodRes = onRequest();
    expect(methodRes.status).toBe(405);
    expect(methodRes.headers.get('Allow')).toBe('POST');

    // DNT / Sec-GPC / cross-origin -> 403
    const forbiddenHeaders: Array<Record<string, string>> = [
      { DNT: '1' },
      { 'Sec-GPC': '1' },
      { Origin: 'https://evil.example' },
    ];
    for (const headers of forbiddenHeaders) {
      const res = await eventsPost({
        request: makeRequest('https://mapyourstars.com/api/events', { name: 'pricing_view', path: '/pricing/' }, headers),
        env: { DB: db },
      });
      expect(res.status).toBe(403);
    }

    // Non-whitelisted event names -> 400
    for (const badName of ['purchase', 'refund', 'page_view', 'arbitrary_event']) {
      const res = await eventsPost({
        request: makeRequest('https://mapyourstars.com/api/events', { name: badName, path: '/pricing/' }, {}, '198.51.100.120'),
        env: { DB: db },
      });
      expect(res.status, badName).toBe(400);
      expect(await res.json()).toEqual({ error: 'invalid_event_name' });
    }

    // Illegal SKU -> 400
    const badSkuRes = await eventsPost({
      request: makeRequest(
        'https://mapyourstars.com/api/events',
        { name: 'checkout_click', path: '/pricing/', props: { sku: 'pro_1499' } },
        {},
        '198.51.100.121',
      ),
      env: { DB: db },
    });
    expect(badSkuRes.status).toBe(400);
    expect(await badSkuRes.json()).toEqual({ error: 'invalid_sku' });

    // Valid event with injected PII fields -> PII stripped completely before D1 insert
    const piiRes = await eventsPost({
      request: makeRequest(
        'https://mapyourstars.com/api/events',
        {
          name: 'pricing_exit_survey',
          path: '/pricing/',
          props: {
            reason: 'want_sample',
            sku: 'personal',
            surface: 'pricing_page',
            email: 'buyer@example.com',
            name: 'Jane Doe',
            dob: '1991-04-12',
            birthDate: '1991-04-12',
            ip: '198.51.100.122',
            comment: 'free text must never enter D1',
          },
        },
        {},
        '198.51.100.122',
      ),
      env: { DB: db },
    });
    expect(piiRes.status).toBe(204);
    expect(rows).toHaveLength(1);
    const savedJson = rows[0][3];
    expect(savedJson).not.toContain('buyer@example.com');
    expect(savedJson).not.toContain('Jane Doe');
    expect(savedJson).not.toContain('1991-04-12');
    expect(savedJson).not.toContain('198.51.100.122');
    expect(savedJson).not.toContain('free text');
    expect(JSON.parse(savedJson)).toEqual({
      reason: 'want_sample',
      sku: 'personal',
      surface: 'pricing_page',
    });
  });

  it('keeps all 6 live catalog SKUs aligned with billing/catalog.mjs and zero $14.99 pricing', () => {
    expect(Array.from(PRICING_SKUS).sort()).toEqual(Object.keys(catalogPrices).sort());
    expect(catalogPrices).toEqual({
      personal: 1900,
      couples: 2900,
      circle: 4900,
      personal_birthday: 2600,
      couples_birthday: 3600,
      circle_birthday: 5600,
    });
  });
});

describe('HLO-1442 client exit survey controller, non-blocking UI, /pricing/ page & sign-in handoff', () => {
  it('enforces >=15s dwell, max 1 display per browser session, checkout suppression, and exact payload on click', () => {
    const storage = makeMemoryStorage();
    const emitted: Array<{ name: string; props: Record<string, unknown>; path?: string }> = [];

    const ctrl1 = createExitSurveyController({
      path: '/pricing/',
      surface: 'pricing_page',
      source: 'pricing_exit_bubble',
      sku: 'personal',
      storage,
      emit: (name, props, opts) => {
        emitted.push({ name, props: props as Record<string, unknown>, path: opts?.path });
        return true;
      },
    });

    // Under 15s dwell -> never triggers
    expect(EXIT_SURVEY_MIN_DWELL_MS).toBe(15_000);
    expect(ctrl1.tryTrigger(0)).toBe(false);
    expect(ctrl1.tryTrigger(14_999)).toBe(false);
    expect(ctrl1.getState().open).toBe(false);

    // At 15s -> triggers once and records in sessionStorage
    expect(ctrl1.tryTrigger(15_000)).toBe(true);
    expect(ctrl1.getState().open).toBe(true);
    expect(storage.data.get(PRICING_EXIT_SURVEY_STORAGE_KEY)).toBe('shown');

    // Second trigger in same controller or a new controller sharing sessionStorage -> blocked (1x per session)
    expect(ctrl1.tryTrigger(25_000)).toBe(false);
    const ctrl2 = createExitSurveyController({
      path: '/',
      surface: 'unlock_modal',
      source: 'unlock_modal_exit_bubble',
      storage,
    });
    expect(ctrl2.tryTrigger(30_000)).toBe(false);

    // Illegal reason rejected; valid pill emits exact payload and blocks double-submit
    expect(ctrl1.submit('not_a_reason')).toBe(false);
    expect(emitted).toHaveLength(0);

    expect(ctrl1.submit('no_google_login')).toBe(true);
    expect(ctrl1.submit('too_expensive')).toBe(false);
    expect(storage.data.get(PRICING_EXIT_SURVEY_STORAGE_KEY)).toBe('submitted');
    expect(emitted).toEqual([
      {
        name: 'pricing_exit_survey',
        path: '/pricing/',
        props: {
          sku: 'personal',
          surface: 'pricing_page',
          source: 'pricing_exit_bubble',
          reason: 'no_google_login',
        },
      },
    ]);
  });

  it('never disturbs active buyers once checkout CTA is clicked and validates upward scroll heuristic', () => {
    const storage = makeMemoryStorage();
    const ctrl = createExitSurveyController({
      path: '/pricing/',
      surface: 'pricing_page',
      source: 'pricing_exit_bubble',
      storage,
    });

    ctrl.markCheckoutClicked();
    expect(ctrl.tryTrigger(20_000)).toBe(false);
    expect(ctrl.getState().open).toBe(false);

    // Mobile upward scroll return intent requires prior scroll down (>=200px) and upward pull
    expect(shouldTriggerMobileUpwardExit({ maxScrollY: 120, currentScrollY: 20, upwardBurstPx: 100 })).toBe(false);
    expect(shouldTriggerMobileUpwardExit({ maxScrollY: 320, currentScrollY: 250, upwardBurstPx: 70 })).toBe(false);
    expect(shouldTriggerMobileUpwardExit({ maxScrollY: 320, currentScrollY: 180, upwardBurstPx: 140 })).toBe(true);
    expect(shouldTriggerMobileUpwardExit({ maxScrollY: 260, currentScrollY: 60, upwardBurstPx: 50 })).toBe(true);
  });

  it('emits clean zero-PII POST payloads to /api/events for all 4 exit survey pill options', () => {
    const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), body: JSON.parse(String(init?.body)) });
      return new Response(null, { status: 204 });
    });

    expect(EXIT_SURVEY_OPTIONS).toEqual([
      { reason: 'too_expensive', label: 'Price feels high' },
      { reason: 'want_sample', label: 'Want to see a full sample first' },
      { reason: 'no_google_login', label: "Don't want to sign in first" },
      { reason: 'just_browsing', label: 'Just exploring for now' },
    ]);

    for (const opt of EXIT_SURVEY_OPTIONS) {
      const ok = emitPricingMicroscope(
        'pricing_exit_survey',
        { sku: 'couples', surface: 'pricing_page', source: 'pricing_exit_bubble', reason: opt.reason },
        { path: '/pricing/', fetchImpl: fetchMock as unknown as typeof fetch, allowed: () => true, probe: false },
      );
      expect(ok).toBe(true);
    }

    expect(calls).toHaveLength(4);
    for (let i = 0; i < EXIT_SURVEY_OPTIONS.length; i++) {
      expect(calls[i].url).toBe(PRICING_EVENTS_ENDPOINT);
      expect(calls[i].body).toEqual({
        name: 'pricing_exit_survey',
        path: '/pricing/',
        props: {
          sku: 'couples',
          surface: 'pricing_page',
          source: 'pricing_exit_bubble',
          reason: EXIT_SURVEY_OPTIONS[i].reason,
        },
      });
    }

    // Reject invalid reason client-side too
    expect(
      buildPricingMicroscopePayload('pricing_exit_survey', '/pricing/', {
        reason: 'illegal_reason' as never,
      }),
    ).toBeNull();
  });

  it('PricingExitSurvey renders non-blocking empty markup initially so main CTAs are never obstructed', () => {
    const html = renderToStaticMarkup(
      createElement(PricingExitSurvey, {
        surface: 'unlock_modal',
        path: '/',
        source: 'unlock_modal_exit_bubble',
        sku: 'personal',
        placement: 'modal',
      }),
    );
    expect(html).toBe('');
  });

  it('ships CSP-safe public/pricing/index.html with exact $19/$29/$49 (+$7) pricing, zero $14.99, and 4 exit survey pills', () => {
    const html = readFileSync(resolve(process.cwd(), 'public/pricing/index.html'), 'utf8');
    expect(html).toContain('<link rel="canonical" href="https://mapyourstars.com/pricing/" />');
    expect(html).toContain('<script src="/pricing/pricing-microscope.js" defer></script>');
    expect(html).not.toMatch(/<script(?:\s+[^>]*)?>[\s\S]*?\S[\s\S]*?<\/script>/i);

    // Exact P02 pricing truth & unchecked birthday add-on
    expect(html).toContain('$19');
    expect(html).toContain('$29');
    expect(html).toContain('$49');
    expect(html).toContain('+$7');
    expect(html).toContain('$26');
    expect(html).toContain('$36');
    expect(html).toContain('$56');
    expect(html).not.toContain('$14.99');
    expect(html).not.toContain('100% upgrade credit');
    expect(html).toMatch(/id="birthday-addon-toggle"[^>]*type="checkbox"/);
    expect(html).not.toMatch(/id="birthday-addon-toggle"[^>]*checked/);
    expect(html).toContain('href="/terms/#refunds"');
    expect(html).toContain('href="/sample-report/"');
    expect(html).toMatch(/personal reflection/i);

    // Exact 1-tap exit survey copy & 4 pills
    expect(html).toContain('Quick 1-tap question: What held you back?');
    expect(html).toContain('Thanks — noted!');
    expect(html).toContain('data-exit-reason="too_expensive"');
    expect(html).toContain('Price feels high');
    expect(html).toContain('data-exit-reason="want_sample"');
    expect(html).toContain('Want to see a full sample first');
    expect(html).toContain('data-exit-reason="no_google_login"');
    expect(html).toContain("Don't want to sign in first");
    expect(html).toContain('data-exit-reason="just_browsing"');
    expect(html).toContain('Just exploring for now');
  });

  it('billing/sign-in.mjs reports auth_wall_hit when unauthenticated and waffo_redirect only on valid Waffo target', async () => {
    const html = renderSignInPage({
      site: catalogSite,
      landing: catalogLanding,
      prices: catalogPrices,
      client: 'test-client-id',
      nonce: 'test-nonce',
      route: 'account',
      challengeHash: 'abc',
      sku: 'personal',
    });
    const script = html.match(/<script nonce="test-nonce">([\s\S]*?)<\/script>/)?.[1];
    expect(script).toBeTruthy();

    // Case 1: unauthenticated visitor hits Google sign-in wall -> auth_wall_hit
    const guestEvents: Array<{ url: string; body: Record<string, unknown> }> = [];
    const guestEls: Record<string, Record<string, unknown>> = {};
    const guestCtx: Record<string, unknown> = {
      URL,
      AbortSignal,
      Set,
      addEventListener() {},
      navigator: { userAgent: 'Mozilla/5.0 Safari/605.1.15' },
      location: { origin: 'https://mapyourstars.com', assign() {}, reload() {}, replace() {} },
      document: {
        getElementById: (id: string) => (guestEls[id] ??= {}),
        createElement: () => ({}),
        head: { append() {} },
      },
      sessionStorage: { removeItem() {}, setItem() {} },
      localStorage: { getItem: () => null },
      fetch: async (path: string, init?: RequestInit) => {
        if (path === '/api/events') {
          guestEvents.push({ url: path, body: JSON.parse(String(init?.body)) });
          return { ok: true, status: 204, json: async () => ({}) };
        }
        return { ok: true, status: 200, json: async () => ({ account: null, products: ['personal'], grants: [] }) };
      },
    };
    guestCtx.window = guestCtx;
    await runInNewContext(script!, guestCtx);
    await new Promise((r) => setTimeout(r, 10));
    expect(guestEvents).toEqual([
      {
        url: '/api/events',
        body: {
          name: 'auth_wall_hit',
          path: '/api/pay/account',
          props: {
            sku: 'personal',
            surface: 'account_checkout',
            source: 'account_checkout',
            reason: 'sign_in_prompt',
          },
        },
      },
    ]);

    // Case 2: authenticated buyer receives valid Waffo redirect URL -> emits waffo_redirect
    const runSignedIn = async (redirectUrl: string) => {
      const events: Array<Record<string, unknown>> = [];
      const destinations: string[] = [];
      const els: Record<string, Record<string, unknown>> = {};
      const ctx: Record<string, unknown> = {
        URL,
        AbortSignal,
        Set,
        addEventListener() {},
        navigator: { userAgent: 'Mozilla/5.0 Safari/605.1.15' },
        location: {
          origin: 'https://mapyourstars.com',
          assign: (u: string) => destinations.push(u),
        },
        document: { getElementById: (id: string) => (els[id] ??= {}) },
        sessionStorage: { removeItem() {}, setItem() {} },
        localStorage: { getItem: () => null },
        fetch: async (path: string, init?: RequestInit) => {
          if (path === '/api/events') {
            events.push(JSON.parse(String(init?.body)));
            return { ok: true, status: 204, json: async () => ({}) };
          }
          return {
            ok: true,
            status: 200,
            json: async () =>
              path === '/api/pay/checkout'
                ? { redirect: redirectUrl, ref: '12345678-1234-1234-1234-123456789abc' }
                : { account: { label: 'm***@example.com', confirmation: 'ok' }, products: ['personal'], grants: [], receiptStatus: 'pending' },
          };
        },
      };
      ctx.window = ctx;
      await runInNewContext(script!, ctx);
      await (els.pay.onclick as () => Promise<void>)();
      return { events, destinations };
    };

    const okResult = await runSignedIn('https://checkout.waffo.ai/pay?s=1');
    expect(okResult.destinations).toEqual(['https://checkout.waffo.ai/pay?s=1']);
    expect(okResult.events).toEqual([
      {
        name: 'waffo_redirect',
        path: '/api/pay/account',
        props: {
          sku: 'personal',
          surface: 'account_checkout',
          source: 'account_checkout',
          provider: 'waffo',
        },
      },
    ]);

    const badResult = await runSignedIn('https://notwaffo.ai/pay');
    expect(badResult.destinations).toEqual([]);
    expect(badResult.events).toEqual([]);
  });

  it('public/pricing/pricing-microscope.js wires pricing_view, +$7 toggle, sample_open, checkout_click & 1-per-session exit survey', () => {
    const scriptSrc = readFileSync(resolve(process.cwd(), 'public/pricing/pricing-microscope.js'), 'utf8');
    const posted: Array<Record<string, unknown>> = [];
    const navTargets: string[] = [];
    const storage = makeMemoryStorage();

    const makeEl = (attrs: Record<string, string> = {}) => {
      const listeners: Record<string, Array<(e?: unknown) => void>> = {};
      return {
        hidden: false,
        checked: false,
        textContent: '',
        getAttribute: (k: string) => attrs[k] ?? null,
        addEventListener: (type: string, fn: (e?: unknown) => void) => {
          (listeners[type] ??= []).push(fn);
        },
        emit: (type: string, ev?: unknown) => {
          for (const fn of listeners[type] ?? []) fn(ev);
        },
      };
    };

    const addonToggle = makeEl();
    const surveyEl = makeEl();
    surveyEl.hidden = true;
    const closeBtn = makeEl();
    const thanksEl = makeEl();
    thanksEl.hidden = true;
    const statusEl = makeEl();

    const pills = [
      makeEl({ 'data-exit-reason': 'too_expensive' }),
      makeEl({ 'data-exit-reason': 'want_sample' }),
      makeEl({ 'data-exit-reason': 'no_google_login' }),
      makeEl({ 'data-exit-reason': 'just_browsing' }),
    ];
    const pillsWrap = Object.assign(makeEl(), {
      querySelectorAll: () => pills,
    });

    const sampleLink = makeEl({ 'data-sample-trigger': 'hero' });
    const checkoutPersonalBtn = makeEl({ 'data-checkout-tier': 'personal' });
    const pricePersonalEl = makeEl();
    const taxPersonalEl = makeEl();

    const docListeners: Record<string, Array<(e?: unknown) => void>> = {};
    let fakeNow = 1_000_000;
    const FakeDate = Object.assign(function () {}, { now: () => fakeNow });

    const ctx: Record<string, unknown> = {
      Date: FakeDate,
      Set,
      Object,
      Array,
      Boolean,
      String,
      JSON,
      encodeURIComponent,
      setTimeout: (fn: () => void) => {
        void fn;
        return 1;
      },
      clearTimeout: () => {},
      navigator: { userAgent: 'Mozilla/5.0 Safari/605.1.15' },
      location: { hostname: 'mapyourstars.com', pathname: '/pricing/', assign: (u: string) => navTargets.push(u) },
      sessionStorage: storage,
      addEventListener: () => {},
      fetch: async (url: string, init?: RequestInit) => {
        if (url === '/api/events') {
          posted.push(JSON.parse(String(init?.body)));
          return { ok: true, status: 204, json: async () => ({}) };
        }
        return { ok: true, status: 200, json: async () => ({ products: ['personal', 'personal_birthday'], access: [] }) };
      },
      document: {
        getElementById: (id: string) =>
          ({
            'birthday-addon-toggle': addonToggle,
            'pricing-exit-survey': surveyEl,
            'pricing-exit-close': closeBtn,
            'pricing-exit-pills': pillsWrap,
            'pricing-exit-thanks': thanksEl,
            'pricing-status': statusEl,
          })[id] ?? null,
        querySelector: (sel: string) =>
          ({
            '[data-tier-price="personal"]': pricePersonalEl,
            '[data-tier-tax="personal"]': taxPersonalEl,
            '[data-checkout-tier="personal"]': checkoutPersonalBtn,
          })[sel] ?? null,
        querySelectorAll: (sel: string) =>
          sel === '[data-sample-trigger]'
            ? [sampleLink]
            : sel === '[data-checkout-tier]'
              ? [checkoutPersonalBtn]
              : [],
        addEventListener: (type: string, fn: (e?: unknown) => void) => {
          (docListeners[type] ??= []).push(fn);
        },
      },
    };
    ctx.window = ctx;

    runInNewContext(scriptSrc, ctx);

    // 1. Initial pricing_view emitted cleanly without probe=1 on production host + human UA
    expect(posted[0]).toEqual({
      name: 'pricing_view',
      path: '/pricing/',
      props: { sku: 'personal', surface: 'pricing_page', source: 'pricing_page' },
    });

    // 2. Toggle optional +$7 Birthday Solar Return add-on -> updates price to $26
    addonToggle.checked = true;
    addonToggle.emit('change');
    expect(pricePersonalEl.textContent).toBe('$26');
    expect(checkoutPersonalBtn.textContent).toBe('Commission Personal — $26');

    // 3. Clicking sample link emits sample_open with active SKU
    sampleLink.emit('click');
    expect(posted[1]).toEqual({
      name: 'sample_open',
      path: '/pricing/',
      props: { sku: 'personal_birthday', surface: 'pricing_page', source: 'sample_cta' },
    });

    // 4. Exit-intent before 15s stays hidden
    fakeNow += 14_000;
    for (const fn of docListeners.mouseleave ?? []) fn({ clientY: 4 });
    expect(surveyEl.hidden).toBe(true);

    // 5. Exit-intent at >=15s reveals survey once and clicking a pill emits pricing_exit_survey
    fakeNow += 2_000;
    for (const fn of docListeners.mouseleave ?? []) fn({ clientY: 4 });
    expect(surveyEl.hidden).toBe(false);
    expect(storage.data.get(PRICING_EXIT_SURVEY_STORAGE_KEY)).toBe('shown');

    pills[0].emit('click');
    expect(pillsWrap.hidden).toBe(true);
    expect(thanksEl.hidden).toBe(false);
    expect(storage.data.get(PRICING_EXIT_SURVEY_STORAGE_KEY)).toBe('submitted');
    expect(posted[2]).toEqual({
      name: 'pricing_exit_survey',
      path: '/pricing/',
      props: {
        sku: 'personal_birthday',
        surface: 'pricing_page',
        source: 'pricing_exit_bubble',
        reason: 'too_expensive',
      },
    });
  });
});
