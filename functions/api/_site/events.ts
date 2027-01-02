import {
  PRICING_MICROSCOPE_EVENTS,
  isProbeRequest,
  resolveEnvVersion,
  sanitizePricingMicroscopeEvent,
} from '../../_lib/pricing-microscope';

interface EventDatabase {
  prepare(sql: string): {
    bind(...values: string[]): {
      run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
    };
  };
}

interface EventContext {
  request: Request;
  env: {
    DB?: EventDatabase;
    SHIPSITE_VERSION_ID?: string;
    CF_PAGES_COMMIT_SHA?: string;
    SHIPSITE_ENVIRONMENT?: string;
  };
}

type Scalar = string | number | boolean;
type Props = Record<string, Scalar>;

const MAX_BODY_BYTES = 8192;
const MAX_PROPS = 24;
const serverOnly = new Set([
  'purchase', 'refund', 'paid_task', 'checkout_started', 'checkout_completed',
  'checkout_expired', 'payment_failed', 'checkout_error',
]);
const moments = new Set(['wait', 'limit', 'result', 'export', 'return', 'page']);
const tags = new Set([
  'format', 'plan', 'plan_id', 'offer', 'offer_id', 'product', 'where', 'reason',
  'capability', 'operation', 'site_version_id', 'source', 'action', 'placement',
]);
const entranceTags = new Set(['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']);
const tagPattern = /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,79}$/;
const reasonPattern = /^[a-z][a-z0-9_]{0,39}$/;

// Short-lived, bounded per-isolate counters; visitor addresses never enter D1.
const counters = new Map<string, { until: number; count: number }>();
function rateLimited(request: Request): boolean {
  const qa = request.headers.get('x-shipsite-qa-visit');
  const key = qa ? `qa:${qa.slice(0, 128)}` : `ip:${request.headers.get('cf-connecting-ip') ?? 'local'}`;
  const now = Date.now();
  const current = counters.get(key);
  if (current && current.until > now) return ++current.count > 120;
  if (counters.size >= 4096) {
    for (const [visitor, counter] of counters) {
      if (counter.until <= now) counters.delete(visitor);
    }
    if (counters.size >= 4096) return true;
  }
  counters.set(key, { until: now + 60000, count: 1 });
  return false;
}

function error(status: number, code: string): Response {
  return Response.json({ error: code }, {
    status,
    headers: { 'Cache-Control': 'no-store', ...(status === 429 ? { 'Retry-After': '60' } : {}) },
  });
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function readPayload(request: Request): Promise<unknown> {
  if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) {
    throw new RangeError('body too large');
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
        throw new RangeError('body too large');
      }
      buffer.set(value, length);
      length += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, length)));
}

function eventProps(name: string, input: unknown): Props | null {
  if (!isObject(input) || Object.keys(input).length > MAX_PROPS) return null;
  const props: Props = Object.create(null);
  const entrance = name === 'page_view' && input.entrance === true;
  if (entrance) props.entrance = true;
  let jobMetrics = 0;
  for (const [key, value] of Object.entries(input)) {
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(key)) return null;
    if (typeof value === 'string') {
      if (value.length > 160) return null;
    } else if (typeof value === 'number') {
      if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER) return null;
    } else if (typeof value !== 'boolean') return null;

    // This site uses aggregate measurement. Never retain session or order identifiers.
    if (['sid', 'attempt_id', 'ref', 'sfr', 'checkout_ref', 'order_id', 'task_id', 'debit_id', 'landing', 'returning'].includes(key)) continue;
    if (key === 'probe' && (value === 1 || value === true)) {
      props.probe = 1;
    } else if (key === 'site_version_id' && typeof value === 'string' && tagPattern.test(value)) {
      props.site_version_id = value;
    } else if (name === 'tool_job') {
      if (key === 'outcome' && typeof value === 'string' && ['ok', 'error', 'stopped'].includes(value)) props.outcome = value;
      else if (key === 'next' && typeof value === 'string' && ['play', 'download', 'adjust', 'retry', 'another', 'leave'].includes(value)) props.next = value;
      else if (key === 'lane' && (value === 'device' || value === 'cloud')) props.lane = value;
      else if (key === 'fmt' && typeof value === 'string' && /^[a-z0-9]{1,12}(?:\+[a-z0-9]{1,12}){0,7}$/.test(value)) props.fmt = value;
      else if ((key === 'reason' || key === 'use') && typeof value === 'string' && reasonPattern.test(value)) props[key] = value;
      else if (['ms', 'dur_s', 'kbps'].includes(key) && typeof value === 'number' && value >= 0) props[key] = value;
      else if (typeof value === 'number' && jobMetrics < 4 && !['probe', 'site_version_id', 'outcome', 'next', 'lane', 'fmt', 'reason', 'use', 'ms', 'dur_s', 'kbps'].includes(key)) {
        props[key] = value;
        jobMetrics++;
      }
    } else if (key === 'retry' && typeof value === 'boolean') {
      props.retry = value;
    } else if (key === 'moment' && typeof value === 'string' && moments.has(value)) {
      props.moment = value;
    } else if (key === 'variant' && typeof value === 'string' && /^[a-z0-9][a-z0-9_.-]{0,39}:[a-z0-9][a-z0-9_.-]{0,39}(?:,[a-z0-9][a-z0-9_.-]{0,39}:[a-z0-9][a-z0-9_.-]{0,39})*$/.test(value)) {
      props.variant = value;
    } else if (entrance && key === 'referrer' && typeof value === 'string' && /^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/i.test(value)) {
      props.referrer = value.toLowerCase();
    } else if (entrance && entranceTags.has(key) && typeof value === 'string' && tagPattern.test(value)) {
      props[key] = value;
    } else if (tags.has(key) && typeof value === 'string' && (key === 'reason' ? reasonPattern : tagPattern).test(value)) {
      props[key] = value;
    } else if (['ms', 'duration', 'duration_ms', 'dur_s'].includes(key) && typeof value === 'number' && value >= 0) {
      props[key] = value;
    }
  }
  if (name === 'task_error' && !props.reason) return null;
  if (name === 'tool_job' && (!props.outcome || !props.next || !props.lane || props.ms === undefined || (props.outcome === 'error' && !props.reason))) return null;
  return props;
}

export async function onRequestPost({ request, env }: EventContext): Promise<Response> {
  if (request.headers.get('DNT') === '1' || request.headers.get('Sec-GPC') === '1' ||
      (request.headers.has('Origin') && request.headers.get('Origin') !== new URL(request.url).origin)) {
    return new Response(null, {status: 403, headers: {'Cache-Control':'no-store'}});
  }
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return error(403, 'invalid_origin');
  if (rateLimited(request)) return error(429, 'rate_limited');

  let body: unknown;
  try {
    body = await readPayload(request);
  } catch (cause) {
    return cause instanceof RangeError ? error(413, 'payload_too_large') : error(400, 'invalid_json');
  }
  if (!isObject(body)) return error(400, 'invalid_event');
  const { name, path, sid } = body;
  if (typeof name !== 'string' || !/^[a-z][a-z0-9_]{1,39}$/.test(name) || serverOnly.has(name)) {
    return error(400, 'invalid_event_name');
  }
  if (typeof path !== 'string' || path.length > 256 || !/^\/(?!\/)[a-zA-Z0-9_./~-]*$/.test(path) || path.split('/').some(part => part === '.' || part === '..')) {
    return error(400, 'invalid_path');
  }
  if (sid !== undefined && sid !== '' && (typeof sid !== 'string' || !/^[0-9a-f]{16}$/.test(sid))) {
    return error(400, 'invalid_sid');
  }
  let props: Props;
  if (PRICING_MICROSCOPE_EVENTS.has(name)) {
    const sanitized = sanitizePricingMicroscopeEvent(name, path, body.props, request.headers, env);
    if (!sanitized.ok) return error(400, sanitized.error);
    props = sanitized.props;
  } else {
    const parsed = eventProps(name, body.props === undefined ? {} : body.props);
    if (!parsed) return error(400, 'invalid_props');
    props = parsed;
    if (props.site_version_id === undefined) {
      const fallbackVersion = resolveEnvVersion(env);
      if (fallbackVersion) props.site_version_id = fallbackVersion;
    }
    if (isProbeRequest(request.headers, isObject(body.props) ? body.props : null, env)) {
      props.probe = 1;
    }
  }

  // Only the site's provisioned event binding is eligible, with no fallback.
  const db = env.DB;
  if (!db) return error(503, 'storage_unavailable');
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const id = 'evt_' + Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  try {
    const result = await db.prepare(
      'INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)',
    ).bind(id, name, path, JSON.stringify(props), new Date().toISOString(), '').run();
    if (!result.success || (result.meta?.changes !== undefined && result.meta.changes !== 1)) {
      return error(503, 'storage_unavailable');
    }
  } catch {
    return error(503, 'storage_unavailable');
  }
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}
