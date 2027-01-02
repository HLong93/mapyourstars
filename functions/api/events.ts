import {
  isPlainObject,
  sanitizePricingMicroscopeEvent,
  type MicroscopeEnv,
} from '../_lib/pricing-microscope';

export interface EventsDatabase {
  prepare(sql: string): {
    bind(...values: string[]): {
      run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
    };
  };
}

export interface EventsContext {
  request: Request;
  env: MicroscopeEnv & {
    DB?: EventsDatabase;
  };
}

const MAX_BODY_BYTES = 8192;

// Short-lived, bounded per-isolate counters; visitor IP addresses never enter D1.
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
  counters.set(key, { until: now + 60_000, count: 1 });
  return false;
}

function jsonError(status: number, code: string): Response {
  return Response.json(
    { error: code },
    {
      status,
      headers: {
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex',
        ...(status === 429 ? { 'Retry-After': '60' } : {}),
      },
    },
  );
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

export function onRequest(): Response {
  return new Response(null, {
    status: 405,
    headers: {
      Allow: 'POST',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
    },
  });
}

export async function onRequestPost({ request, env }: EventsContext): Promise<Response> {
  const origin = request.headers.get('origin');
  if (
    request.headers.get('DNT') === '1' ||
    request.headers.get('Sec-GPC') === '1' ||
    (origin !== null && origin !== new URL(request.url).origin)
  ) {
    return new Response(null, {
      status: 403,
      headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
    });
  }
  if (rateLimited(request)) return jsonError(429, 'rate_limited');

  let body: unknown;
  try {
    body = await readPayload(request);
  } catch (cause) {
    return cause instanceof RangeError ? jsonError(413, 'payload_too_large') : jsonError(400, 'invalid_json');
  }
  if (!isPlainObject(body)) return jsonError(400, 'invalid_event');

  const sanitized = sanitizePricingMicroscopeEvent(
    body.name,
    body.path,
    body.props,
    request.headers,
    env,
  );
  if (!sanitized.ok) return jsonError(400, sanitized.error);

  const db = env.DB;
  if (!db) return jsonError(503, 'storage_unavailable');

  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const id = 'evt_' + Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

  try {
    const result = await db
      .prepare('INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(id, String(body.name), String(body.path), JSON.stringify(sanitized.props), new Date().toISOString(), '')
      .run();
    if (!result.success || (result.meta?.changes !== undefined && result.meta.changes !== 1)) {
      return jsonError(503, 'storage_unavailable');
    }
  } catch {
    return jsonError(503, 'storage_unavailable');
  }

  return new Response(null, {
    status: 204,
    headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  });
}
