import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error Cloudflare Pages Functions middleware is plain JS without a .d.ts file.
import { onRequest as middlewareOnRequest } from '../functions/_middleware.js';
import { onRequestPost, type EmailLeadDatabase } from '../functions/api/email-report';
import { ArrivalHero } from '../src/components/ArrivalHero';
import { resolveEmailSummaryOutcome } from '../src/components/EmailSummaryCard';
import { UnlockModal } from '../src/components/UnlockModal';
import { getPricingTiers } from '../src/lib/checkout';

function makeDb(behavior: 'ok' | 'fail' | 'throw') {
  const db: EmailLeadDatabase = {
    prepare: vi.fn(() => ({
      run: vi.fn(async () => {
        if (behavior === 'throw') throw new Error('d1_down');
        return { success: behavior === 'ok', meta: { changes: behavior === 'ok' ? 1 : 0 } };
      }),
      bind: vi.fn(() => ({
        run: vi.fn(async () => {
          if (behavior === 'throw') throw new Error('d1_down');
          return { success: behavior === 'ok', meta: { changes: behavior === 'ok' ? 1 : 0 } };
        }),
      })),
    })),
  };
  return db;
}

function makePostRequest(body: unknown, ip: string) {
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
  vi.restoreAllMocks();
});

describe('HLO-1025 APP-01: 14-day satisfaction refund & honest upgrade wording', () => {
  it('aligns public/terms/index.html with #refunds anchor, 14-day refund, and upgrade receipt review', () => {
    const termsHtml = readFileSync(resolve(process.cwd(), 'public/terms/index.html'), 'utf8');
    expect(termsHtml).toContain('<h2 id="refunds">Refunds and delivery</h2>');
    expect(termsHtml).toContain('14-day satisfaction refund guarantee');
    expect(termsHtml).toContain(
      'Already purchased an edition and want to upgrade? Email hello@mapyourstars.com with your receipt before upgrading',
    );
    expect(termsHtml).toContain('Statutory rights remain unaffected.');
  });

  it('removes "100% upgrade credit" from checkout tiers, UnlockModal, and MonographReader', () => {
    const files = [
      'src/lib/checkout.ts',
      'src/components/UnlockModal.tsx',
      'src/components/MonographReader.tsx',
      'public/terms/index.html',
    ];
    for (const rel of files) {
      const content = readFileSync(resolve(process.cwd(), rel), 'utf8');
      expect(content, rel).not.toContain('100% upgrade credit');
    }

    const tiers = getPricingTiers('standard');
    expect(tiers[0].priceCents).toBe(1900);
    expect(tiers[1].priceCents).toBe(2900);
    expect(tiers[2].priceCents).toBe(4900);
    expect(tiers[0].upgradeNote).toBe(
      'Already purchased? Email hello@mapyourstars.com with your receipt before upgrading',
    );
    expect(tiers[1].upgradeNote).toBe(
      'Already purchased? Email hello@mapyourstars.com with your receipt before upgrading',
    );
  });
});

describe('HLO-1025 APP-04: UnlockModal pre-tax subtotal & unchecked birthday add-on', () => {
  const baseProps = {
    open: true,
    onEnterDetails: () => {},
    onClose: () => {},
    onOpenSampleReport: () => {},
    onDemoUnlock: () => {},
    isDemoUnlocked: false,
    couplesMode: false,
    birthDate: '1992-07-19',
    birthCity: 'Lisbon',
  };

  it('renders Personal subtotal as USD (before tax) with Google sign-in -> Waffo handoff and unchecked add-on', () => {
    const html = renderToStaticMarkup(createElement(UnlockModal, baseProps));
    const plain = html.replace(/<[^>]+>/g, '');
    expect(plain).toContain('Subtotal: $19 USD (before tax) · Next: Google sign-in → Waffo');
    expect(plain).toContain('14-day satisfaction refund');
    expect(plain).not.toContain('100% upgrade credit');
    expect(html).toContain('href="/terms/#refunds"');
    expect(html).toMatch(/id="unlock-birthday-addon"[^>]*type="checkbox"/);
    expect(html).not.toMatch(/id="unlock-birthday-addon"[^>]*checked/);
  });

  it('renders Couples subtotal dynamically as $29 USD (before tax)', () => {
    const html = renderToStaticMarkup(
      createElement(UnlockModal, { ...baseProps, couplesMode: true, initialTier: 'couples' }),
    );
    const plain = html.replace(/<[^>]+>/g, '');
    expect(plain).toContain('Subtotal: $29 USD (before tax) · Next: Google sign-in → Waffo');
    expect(plain).not.toContain('100% upgrade credit');
  });
});

describe('HLO-1025 MY1: ArrivalHero birth-time example sky shortcut & sample report link', () => {
  it('renders the example sky button near birth time and direct /sample-report/ link', () => {
    const html = renderToStaticMarkup(
      createElement(ArrivalHero, {
        birthInput: { birthDate: '', birthTime: '', tz: 'UTC' },
        onChangeBirthInput: () => {},
        activePresetId: null,
        onSelectPreset: () => {},
        timezone: {
          utcDate: new Date('1992-07-19T06:42:00.000Z'),
          utcIso: '1992-07-19T06:42:00.000Z',
          offsetMinutes: 0,
          isDstAmbiguous: false,
          isDstNonExistent: false,
          isPre1970: false,
          notes: [],
        },
        preferEarlierDst: true,
        onChangePreferEarlierDst: () => {},
        deltaMinutes: 0,
        onToggleUnsureTime: () => {},
        onEnterStudio: () => {},
        onNavigate: () => {},
        onOpenUnlock: () => {},
        onPrepareStudio: () => {},
      }),
    );
    expect(html).toContain("Don&#x27;t know your birth time? Explore an example sky");
    expect(html).toContain('href="/sample-report/"');
    expect(html).toContain('Read a full sample report');
  });
});

describe('HLO-1025 /refund 308 redirect in functions/_middleware.js', () => {
  it('redirects /refund, /refund/, and query strings to /terms/#refunds with 308 and no-store', async () => {
    const cases = [
      ['/refund', 'GET', '/terms/#refunds'],
      ['/refund/', 'GET', '/terms/#refunds'],
      ['/refund', 'HEAD', '/terms/#refunds'],
      ['/refund/', 'HEAD', '/terms/#refunds'],
      ['/refund?src=footer', 'GET', '/terms/?src=footer#refunds'],
    ] as const;

    for (const [path, method, expectedLocation] of cases) {
      const next = vi.fn(async () => new Response('should not run', { status: 404 }));
      const res = await middlewareOnRequest({
        request: new Request(`https://mapyourstars.com${path}`, { method }),
        next,
      });
      expect(next).not.toHaveBeenCalled();
      expect(res.status).toBe(308);
      expect(res.headers.get('Location')).toBe(expectedLocation);
      expect(res.headers.get('Cache-Control')).toBe('private, no-store');
      expect(res.headers.get('X-Robots-Tag')).toBe('noindex, follow');
      expect(res.headers.get('Cloudflare-CDN-Cache-Control')).toBeNull();
    }
  });
});

describe('HLO-1025 MY2: /api/email-report 4-state matrix & resolveEmailSummaryOutcome', () => {
  it('handles TT, FT, TF -> 200 and FF -> 503 delivery_unavailable (plus honeypot 200)', async () => {
    const payload = {
      email: 'reader@example.com',
      marketing_opt_in: false,
      summary: { dominantLine: 'Venus MC', topCities: [{ name: 'Lisbon', score: 88 }] },
    };

    // TT
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ id: 'ok' }), { status: 200 })),
    );
    const ttRes = await onRequestPost({
      request: makePostRequest(payload, '203.0.113.50'),
      env: { DB: makeDb('ok'), RESEND_API_KEY: 're_test' },
    });
    expect(ttRes.status).toBe(200);
    expect(await ttRes.json()).toEqual({ ok: true, delivered: true, saved: true });

    // FT (DB throws, Resend ok)
    const ftRes = await onRequestPost({
      request: makePostRequest(payload, '203.0.113.51'),
      env: { DB: makeDb('throw'), RESEND_API_KEY: 're_test' },
    });
    expect(ftRes.status).toBe(200);
    expect(await ftRes.json()).toEqual({ ok: true, delivered: true, saved: false });

    // TF (DB ok, Resend 500)
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('err', { status: 500 })),
    );
    const tfRes = await onRequestPost({
      request: makePostRequest(payload, '203.0.113.52'),
      env: { DB: makeDb('ok'), RESEND_API_KEY: 're_test' },
    });
    expect(tfRes.status).toBe(200);
    expect(await tfRes.json()).toEqual({ ok: true, delivered: false, saved: true });

    // FF (DB throws, Resend 500)
    const ffRes = await onRequestPost({
      request: makePostRequest(payload, '203.0.113.53'),
      env: { DB: makeDb('throw'), RESEND_API_KEY: 're_test' },
    });
    expect(ffRes.status).toBe(503);
    expect(await ffRes.json()).toEqual({
      ok: false,
      delivered: false,
      saved: false,
      error: 'delivery_unavailable',
    });

    // Honeypot remains silent 200
    const hpRes = await onRequestPost({
      request: makePostRequest({ ...payload, website: 'https://bot.invalid' }, '203.0.113.54'),
      env: { DB: makeDb('throw'), RESEND_API_KEY: 're_test' },
    });
    expect(hpRes.status).toBe(200);
    expect(await hpRes.json()).toEqual({ ok: true, delivered: false, saved: false });
  });

  it('never clears email or reports success when saved=false and delivered=false', () => {
    expect(
      resolveEmailSummaryOutcome(true, { ok: true, delivered: true, saved: true }),
    ).toMatchObject({ status: 'sent', clearEmail: true, telemetryEvent: 'email_summary_success' });

    expect(
      resolveEmailSummaryOutcome(true, { ok: true, delivered: true, saved: false }),
    ).toMatchObject({ status: 'sent', clearEmail: true, telemetryEvent: 'email_summary_success' });

    expect(
      resolveEmailSummaryOutcome(true, { ok: true, delivered: false, saved: true }),
    ).toMatchObject({ status: 'saved', clearEmail: true, telemetryEvent: 'email_summary_success' });

    const ff503 = resolveEmailSummaryOutcome(false, {
      ok: false,
      delivered: false,
      saved: false,
      error: 'delivery_unavailable',
    });
    expect(ff503).toMatchObject({
      status: 'error',
      clearEmail: false,
      telemetryEvent: 'email_summary_error',
      errorReason: 'delivery_unavailable',
    });

    // Defensive check even if a proxy/response returned HTTP 200 with ok:true but both flags false
    const ff200 = resolveEmailSummaryOutcome(true, { ok: true, delivered: false, saved: false });
    expect(ff200).toMatchObject({
      status: 'error',
      clearEmail: false,
      telemetryEvent: 'email_summary_error',
      errorReason: 'delivery_unavailable',
    });
  });
});
