interface LeadStatement {
  bind(...values: Array<string | number>): {
    run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
  };
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
}

export interface EmailLeadDatabase {
  prepare(sql: string): LeadStatement;
}

export interface EmailReportContext {
  request: Request;
  env: {
    DB?: EmailLeadDatabase;
    RESEND_API_KEY?: string;
    RESEND_FROM_EMAIL?: string;
    PUBLIC_SITE_URL?: string;
  };
}

export interface SafeCityHighlight {
  name: string;
  country?: string;
  score?: number;
  line?: string;
}

export interface SafeAstroSummary {
  focus?: string;
  headline?: string;
  dominantLine?: string;
  primaryCorridor?: string;
  selectedLines?: string[];
  topCities?: SafeCityHighlight[];
  locale?: string;
}

const MAX_BODY_BYTES = 8192;
const EMAIL_PATTERN = /^[^\s@<>()[\]\\,;:"']+@[^\s@<>()[\]\\,;:"']+\.[^\s@<>()[\]\\,;:"']{2,}$/;
const DATE_LEAK_PATTERN = /\b(?:19|20)\d{2}[-/.](?:0?[1-9]|1[0-2])[-/.](?:0?[1-9]|[12]\d|3[01])\b|\b(?:0?[1-9]|[12]\d|3[01])[-/.](?:0?[1-9]|1[0-2])[-/.](?:19|20)\d{2}\b/;
const TIME_LEAK_PATTERN = /\b(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?\s*(?:am|pm|utc|gmt)?\b/i;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
};

const CREATE_TABLE_SQL = `CREATE TABLE IF NOT EXISTS email_leads (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  site TEXT NOT NULL,
  marketing_opt_in INTEGER NOT NULL DEFAULT 0,
  summary_json TEXT NOT NULL,
  created_at TEXT NOT NULL
)`;

const INSERT_LEAD_SQL =
  'INSERT INTO email_leads (id, email, site, marketing_opt_in, summary_json, created_at) VALUES (?, ?, ?, ?, ?, ?)';

// Bounded isolate-local rate limiter; visitor IPs are never written to D1.
const rateMap = new Map<string, { until: number; count: number }>();

function isRateLimited(request: Request): boolean {
  const ip = request.headers.get('cf-connecting-ip') ?? 'local';
  const now = Date.now();
  const current = rateMap.get(ip);
  if (current && current.until > now) {
    current.count += 1;
    return current.count > 20;
  }
  if (rateMap.size >= 2048) {
    for (const [k, v] of rateMap) {
      if (v.until <= now) rateMap.delete(k);
    }
    if (rateMap.size >= 2048) return true;
  }
  rateMap.set(ip, { until: now + 60_000, count: 1 });
  return false;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function readJsonBody(request: Request): Promise<unknown> {
  if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) {
    throw new RangeError('payload_too_large');
  }
  const reader = request.body?.getReader();
  if (!reader) return null;
  const buffer = new Uint8Array(MAX_BODY_BYTES);
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (length + value.byteLength > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new RangeError('payload_too_large');
      }
      buffer.set(value, length);
      length += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, length)));
}

function cleanText(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (!trimmed) return undefined;
  if (DATE_LEAK_PATTERN.test(trimmed) || TIME_LEAK_PATTERN.test(trimmed)) return undefined;
  return trimmed.slice(0, maxLen);
}

/**
 * Strictly allowlists non-PII astrocartography summary fields.
 * Birth dates, birth times, birthplaces, coordinates, and personal names are never accepted.
 */
export function sanitizeSummary(input: unknown): SafeAstroSummary {
  if (!isRecord(input)) return {};
  const summary: SafeAstroSummary = {};

  const focus = cleanText(input.focus, 32);
  if (focus) summary.focus = focus;

  const headline = cleanText(input.headline, 120);
  if (headline) summary.headline = headline;

  const dominantLine = cleanText(input.dominantLine, 60);
  if (dominantLine) summary.dominantLine = dominantLine;

  const primaryCorridor = cleanText(input.primaryCorridor, 80);
  if (primaryCorridor) summary.primaryCorridor = primaryCorridor;

  const locale = cleanText(input.locale, 12);
  if (locale && /^[a-z]{2}(?:-[A-Z]{2})?$/.test(locale)) summary.locale = locale;

  if (Array.isArray(input.selectedLines)) {
    const lines = input.selectedLines
      .map((item) => cleanText(item, 40))
      .filter((item): item is string => Boolean(item))
      .slice(0, 12);
    if (lines.length > 0) summary.selectedLines = lines;
  }

  if (Array.isArray(input.topCities)) {
    const cities: SafeCityHighlight[] = [];
    for (const rawCity of input.topCities.slice(0, 3)) {
      if (!isRecord(rawCity)) continue;
      const name = cleanText(rawCity.name, 60);
      if (!name) continue;
      const entry: SafeCityHighlight = { name };
      const country = cleanText(rawCity.country, 60);
      if (country) entry.country = country;
      const line = cleanText(rawCity.line, 48);
      if (line) entry.line = line;
      if (typeof rawCity.score === 'number' && Number.isFinite(rawCity.score)) {
        entry.score = Math.max(0, Math.min(100, Math.round(rawCity.score)));
      }
      cities.push(entry);
    }
    if (cities.length > 0) summary.topCities = cities;
  }

  return summary;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildLeadId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return 'lead_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function buildEmailContent(summary: SafeAstroSummary, siteUrl: string, marketingOptIn: boolean) {
  const safeUrl = /^https:\/\/[a-z0-9.-]+/i.test(siteUrl) ? siteUrl.replace(/\/+$/, '') : 'https://mapyourstars.com';
  const linesText = summary.selectedLines?.length ? summary.selectedLines.join(', ') : 'Active planetary lines';
  const citiesHtml = summary.topCities?.length
    ? `<ul style="padding-left:18px;margin:10px 0 18px;color:#1b1611;">${summary.topCities
        .map((c) => {
          const meta = [c.country, c.line, typeof c.score === 'number' ? `Score ${c.score}` : undefined]
            .filter(Boolean)
            .join(' — ');
          return `<li style="margin:6px 0;"><strong>${escapeHtml(c.name)}</strong>${meta ? ` (${escapeHtml(meta)})` : ''}</li>`;
        })
        .join('')}</ul>`
    : '';

  const citiesPlain = summary.topCities?.length
    ? summary.topCities
        .map((c, i) => {
          const meta = [c.country, c.line, typeof c.score === 'number' ? `Score ${c.score}` : undefined]
            .filter(Boolean)
            .join(' — ');
          return `${i + 1}. ${c.name}${meta ? ` (${meta})` : ''}`;
        })
        .join('\n')
    : 'Open MapYourStars anytime to revisit your world lines.';

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f4ece0;color:#1b1611;font-family:Georgia,serif;line-height:1.6;">
    <div style="max-width:560px;margin:0 auto;background:#faf5ec;border:1px solid #c9ad79;padding:28px;">
      <p style="margin:0 0 8px;font-family:system-ui,sans-serif;font-size:12px;color:#7a582e;letter-spacing:0.06em;">MapYourStars Observatory Summary</p>
      <h1 style="margin:0 0 12px;font-size:24px;font-weight:600;color:#1b1611;">${escapeHtml(summary.headline || 'Your Astrocartography Highlights')}</h1>
      ${summary.dominantLine ? `<p style="margin:0 0 8px;font-family:system-ui,sans-serif;font-size:14px;"><strong>Lead signature:</strong> ${escapeHtml(summary.dominantLine)}${summary.primaryCorridor ? ` (${escapeHtml(summary.primaryCorridor)})` : ''}</p>` : ''}
      ${summary.focus ? `<p style="margin:0 0 8px;font-family:system-ui,sans-serif;font-size:14px;"><strong>Focus lens:</strong> ${escapeHtml(summary.focus)}</p>` : ''}
      <p style="margin:0 0 14px;font-family:system-ui,sans-serif;font-size:14px;"><strong>Selected planetary lines:</strong> ${escapeHtml(linesText)}</p>
      ${citiesHtml ? `<h2 style="margin:16px 0 6px;font-size:17px;color:#1b1611;">Top destinations from your view</h2>${citiesHtml}` : ''}
      <p style="margin:18px 0;font-family:system-ui,sans-serif;font-size:14px;">
        <a href="${escapeHtml(safeUrl)}/" style="display:inline-block;background:#7a582e;color:#fbf7f0;text-decoration:none;padding:10px 18px;border-radius:6px;font-weight:600;">Return to MapYourStars Atlas</a>
      </p>
      <hr style="border:none;border-top:1px solid #dfd2bc;margin:20px 0;" />
      <p style="margin:0;font-family:system-ui,sans-serif;font-size:12px;color:#5d4f41;">
        Privacy notice: MapYourStars computes birth charts locally in your browser. Your birth date, birth time, and birthplace were never uploaded or included in this summary.
        ${marketingOptIn ? ' You opted in to occasional astrocartography guides; reply or email hello@mapyourstars.com anytime to unsubscribe.' : ' You requested this one-time summary only and were not subscribed to marketing emails.'}
      </p>
    </div>
  </body>
</html>`;

  const text = [
    'MapYourStars — Your Astrocartography Summary',
    '',
    summary.headline ? `Summary: ${summary.headline}` : '',
    summary.dominantLine
      ? `Lead signature: ${summary.dominantLine}${summary.primaryCorridor ? ` (${summary.primaryCorridor})` : ''}`
      : '',
    summary.focus ? `Focus lens: ${summary.focus}` : '',
    `Selected planetary lines: ${linesText}`,
    '',
    'Top destinations:',
    citiesPlain,
    '',
    `Open the atlas: ${safeUrl}/`,
    '',
    'Privacy notice: Your birth date, birth time, and birthplace stay strictly in your browser and were never uploaded.',
    marketingOptIn
      ? 'You opted in to occasional astrocartography guides. Email hello@mapyourstars.com anytime to unsubscribe.'
      : 'This is a one-time summary email. You were not subscribed to marketing updates.',
  ]
    .filter(Boolean)
    .join('\n');

  return { html, text };
}

export function onRequest(): Response {
  return new Response(null, {
    status: 405,
    headers: { Allow: 'POST', ...NO_STORE_HEADERS },
  });
}

export async function onRequestPost({ request, env }: EmailReportContext): Promise<Response> {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json({ ok: false, error: 'invalid_origin' }, { status: 403, headers: NO_STORE_HEADERS });
  }
  if (isRateLimited(request)) {
    return Response.json(
      { ok: false, error: 'rate_limited' },
      { status: 429, headers: { ...NO_STORE_HEADERS, 'Retry-After': '60' } },
    );
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch (cause) {
    const status = cause instanceof RangeError ? 413 : 400;
    const code = cause instanceof RangeError ? 'payload_too_large' : 'invalid_json';
    return Response.json({ ok: false, error: code }, { status, headers: NO_STORE_HEADERS });
  }

  if (!isRecord(body)) {
    return Response.json({ ok: false, error: 'invalid_payload' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  // Silent honeypot success: bots receive clean 200 with zero persistence or mail dispatch.
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    return Response.json({ ok: true, delivered: false, saved: false }, { status: 200, headers: NO_STORE_HEADERS });
  }

  const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!rawEmail || rawEmail.length > 254 || /[\r\n]/.test(rawEmail) || !EMAIL_PATTERN.test(rawEmail)) {
    return Response.json({ ok: false, error: 'invalid_email' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const marketingOptIn = body.marketing_opt_in === true;
  const safeSummary = sanitizeSummary(body.summary);

  let saved = false;
  if (env.DB) {
    try {
      await env.DB.prepare(CREATE_TABLE_SQL).run();
      const result = await env.DB.prepare(INSERT_LEAD_SQL)
        .bind(
          buildLeadId(),
          rawEmail,
          'mapyourstars',
          marketingOptIn ? 1 : 0,
          JSON.stringify(safeSummary),
          new Date().toISOString(),
        )
        .run();
      saved = Boolean(result?.success);
    } catch {
      saved = false;
    }
  }

  let delivered = false;
  const resendKey = env.RESEND_API_KEY?.trim();
  if (resendKey) {
    try {
      const from = env.RESEND_FROM_EMAIL?.trim() || 'MapYourStars <hello@mapyourstars.com>';
      const siteUrl = env.PUBLIC_SITE_URL?.trim() || 'https://mapyourstars.com';
      const { html, text } = buildEmailContent(safeSummary, siteUrl, marketingOptIn);
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [rawEmail],
          subject: 'Your MapYourStars Astrocartography Summary',
          html,
          text,
        }),
      });
      delivered = response.ok;
    } catch {
      delivered = false;
    }
  }

  if (!saved && !delivered) {
    return Response.json(
      { ok: false, delivered: false, saved: false, error: 'delivery_unavailable' },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }
  return Response.json({ ok: true, delivered, saved }, { status: 200, headers: NO_STORE_HEADERS });
}
