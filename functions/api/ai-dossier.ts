import {
  buildAiDossierSystemPrompt,
  buildAiDossierUserPrompt,
  buildDeterministicDossier,
  sanitizeAiDossierInput,
  validateAiDossierOutput,
  type AiRelocationDossier,
  type SanitizedAiDossierInput,
} from '../_lib/ai-dossier-core';

export interface AiDossierEnv {
  AI_API_KEY?: string;
  AI_API_BASE_URL?: string;
  AI_MODEL?: string;
  OPENAI_API_KEY?: string;
  DEEPSEEK_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
}

export interface AiDossierContext {
  request: Request;
  env: AiDossierEnv;
}

const MAX_BODY_BYTES = 16384;
export const UPSTREAM_TIMEOUT_MS = 11_500;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
};

// Bounded isolate-local rate limiter; visitor IPs are never persisted or logged.
const rateMap = new Map<string, { until: number; count: number }>();

function isRateLimited(request: Request): boolean {
  const ip = request.headers.get('cf-connecting-ip') ?? 'local';
  const now = Date.now();
  const current = rateMap.get(ip);
  if (current && current.until > now) {
    current.count += 1;
    return current.count > 15;
  }
  if (rateMap.size >= 2048) {
    for (const [key, value] of rateMap) {
      if (value.until <= now) rateMap.delete(key);
    }
    if (rateMap.size >= 2048) return true;
  }
  rateMap.set(ip, { until: now + 60_000, count: 1 });
  return false;
}

function isSameOriginAllowed(request: Request): boolean {
  const expectedOrigin = new URL(request.url).origin;
  const origin = request.headers.get('origin');
  if (origin) {
    return origin === expectedOrigin;
  }
  const referer = request.headers.get('referer');
  if (referer) {
    try {
      return new URL(referer).origin === expectedOrigin;
    } catch {
      return false;
    }
  }
  return false;
}

function isJsonContentType(request: Request): boolean {
  const mediaType = (request.headers.get('content-type') ?? '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  return mediaType === 'application/json';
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

export interface ResolvedProviderConfig {
  apiKey: string;
  endpointUrl: string;
  model: string;
  displayLabel: string;
}

/**
 * Resolves a pluggable OpenAI-compatible provider from Cloudflare Pages Secrets.
 * Never modifies wrangler.toml; gracefully returns null when no key is configured.
 */
export function resolveAiProvider(env: AiDossierEnv): ResolvedProviderConfig | null {
  const explicitKey = env.AI_API_KEY?.trim();
  const openaiKey = env.OPENAI_API_KEY?.trim();
  const deepseekKey = env.DEEPSEEK_API_KEY?.trim();
  const openrouterKey = env.OPENROUTER_API_KEY?.trim();

  const apiKey = explicitKey || openaiKey || deepseekKey || openrouterKey;
  if (!apiKey) return null;

  let baseUrl = env.AI_API_BASE_URL?.trim();
  let defaultModel = 'gpt-4o-mini';

  if (!baseUrl) {
    if (explicitKey || openaiKey) {
      baseUrl = 'https://api.openai.com/v1';
      defaultModel = 'gpt-4o-mini';
    } else if (deepseekKey) {
      baseUrl = 'https://api.deepseek.com/v1';
      defaultModel = 'deepseek-chat';
    } else {
      baseUrl = 'https://openrouter.ai/api/v1';
      defaultModel = 'openai/gpt-4o-mini';
    }
  } else if (baseUrl.includes('deepseek.com')) {
    defaultModel = 'deepseek-chat';
  }

  if (!/^https:\/\/[a-z0-9.-]+/i.test(baseUrl)) {
    return null;
  }

  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const endpointUrl = normalizedBase.endsWith('/chat/completions')
    ? normalizedBase
    : `${normalizedBase}/chat/completions`;
  const model = env.AI_MODEL?.trim() || defaultModel;

  return {
    apiKey,
    endpointUrl,
    model,
    displayLabel: 'Editorial AI Synthesis',
  };
}

function extractJsonObject(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace < 0 || lastBrace <= firstBrace) return null;
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
}

async function synthesizeWithProvider(
  input: SanitizedAiDossierInput,
  provider: ResolvedProviderConfig,
): Promise<AiRelocationDossier | null> {
  const response = await fetch(provider.endpointUrl, {
    method: 'POST',
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    headers: {
      Authorization: `Bearer ${provider.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: provider.model,
      temperature: 0.65,
      max_tokens: 1950,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: buildAiDossierSystemPrompt() },
        { role: 'user', content: buildAiDossierUserPrompt(input) },
      ],
    }),
  });

  if (!response.ok) return null;

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) return null;

  const parsed = extractJsonObject(content);
  return validateAiDossierOutput(parsed, input, provider.displayLabel);
}

export function onRequest(): Response {
  return new Response(null, {
    status: 405,
    headers: { Allow: 'POST', ...NO_STORE_HEADERS },
  });
}

export async function onRequestPost({ request, env }: AiDossierContext): Promise<Response> {
  if (!isSameOriginAllowed(request)) {
    return Response.json(
      { ok: false, error: 'invalid_origin' },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  if (!isJsonContentType(request)) {
    return Response.json(
      { ok: false, error: 'unsupported_media_type' },
      { status: 415, headers: NO_STORE_HEADERS },
    );
  }

  if (isRateLimited(request)) {
    return Response.json(
      { ok: false, error: 'rate_limited' },
      { status: 429, headers: { ...NO_STORE_HEADERS, 'Retry-After': '60' } },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await readJsonBody(request);
  } catch (cause) {
    const status = cause instanceof RangeError ? 413 : 400;
    const code = cause instanceof RangeError ? 'payload_too_large' : 'invalid_json';
    return Response.json({ ok: false, error: code }, { status, headers: NO_STORE_HEADERS });
  }

  const sanitized = sanitizeAiDossierInput(rawBody);
  if (!sanitized) {
    return Response.json(
      { ok: false, error: 'invalid_dossier_payload' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const provider = resolveAiProvider(env ?? {});
  let dossier: AiRelocationDossier | null = null;
  let fallbackUsed = false;

  if (provider) {
    try {
      dossier = await synthesizeWithProvider(sanitized, provider);
    } catch {
      dossier = null;
    }
    if (!dossier) {
      fallbackUsed = true;
    }
  }

  if (!dossier) {
    dossier = buildDeterministicDossier(sanitized);
  }

  return Response.json(
    {
      ok: true,
      zeroPiiEnforced: true,
      fallbackUsed,
      dossier,
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
