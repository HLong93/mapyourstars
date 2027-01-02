import {
  buildAiDossierSystemPrompt,
  buildAiDossierUserPrompt,
  buildDeterministicDossier,
  getProviderDisplayLabel,
  normalizeAiLocale,
  sanitizeAiDossierInput,
  validateAiDossierOutput,
  type AiRelocationDossier,
  type SanitizedAiDossierInput,
} from '../_lib/ai-dossier-core';

export interface AiDossierEnv {
  AI_API_KEY?: string;
  AI_API_BASE_URL?: string;
  AI_BASE_URL?: string;
  AI_MODEL?: string;
  AI_FALLBACK_MODEL?: string;
  OPENAI_API_KEY?: string;
  DEEPSEEK_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
}

export interface AiDossierContext {
  request: Request;
  env: AiDossierEnv;
}

const MAX_BODY_BYTES = 16384;
// Cloudflare Pages Functions fetch() I/O does not count toward CPU time.
// Calibrated from live Workers AI telemetry (HLO-1241 / HLO-1386):
// Llama 3.3 70B completes structured JSON in 13-19s; single-model ceiling 22s;
// dual-model failover 21s primary + 14s backup (<= 35s total).
export const UPSTREAM_TIMEOUT_MS = 35_000;
export const SINGLE_MODEL_TIMEOUT_MS = 22_000;
export const PRIMARY_ATTEMPT_TIMEOUT_MS = 21_000;
export const FALLBACK_ATTEMPT_TIMEOUT_MS = 14_000;
export const MIN_FALLBACK_TIMEOUT_MS = 2_500;

export const WORKERS_AI_LLAMA_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
export const WORKERS_AI_MISTRAL_MODEL = '@cf/mistralai/mistral-small-3.1-24b-instruct';

const WORKERS_AI_SHORT_ALIASES: Record<string, string> = {
  'llama-3.3-70b-instruct-fp8-fast': WORKERS_AI_LLAMA_MODEL,
  'mistral-small-3.1-24b-instruct': WORKERS_AI_MISTRAL_MODEL,
};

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
  let expectedOrigin: string;
  try {
    expectedOrigin = new URL(request.url).origin;
  } catch {
    return false;
  }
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
  fallbackModel?: string;
  displayLabel: string;
}

function isCloudflareWorkersAiUrl(url: string): boolean {
  return /api\.cloudflare\.com\/client\/v4\/accounts\/[^/]+\/ai\b/i.test(url);
}

function normalizeModelForEndpoint(rawModel: string, endpointUrl: string): string {
  const trimmed = rawModel.trim();
  if (!trimmed) return trimmed;
  if (isCloudflareWorkersAiUrl(endpointUrl)) {
    const alias = WORKERS_AI_SHORT_ALIASES[trimmed.toLowerCase()];
    if (alias) return alias;
  }
  return trimmed;
}

function inferAutoFallbackModel(primaryModel: string, endpointUrl: string): string | undefined {
  const lower = primaryModel.toLowerCase();
  const useWorkersPrefix = isCloudflareWorkersAiUrl(endpointUrl) || lower.startsWith('@cf/');
  if (lower.includes('llama-3.3-70b-instruct-fp8-fast')) {
    return useWorkersPrefix ? WORKERS_AI_MISTRAL_MODEL : 'mistral-small-3.1-24b-instruct';
  }
  if (lower.includes('mistral-small-3.1-24b-instruct')) {
    return useWorkersPrefix ? WORKERS_AI_LLAMA_MODEL : 'llama-3.3-70b-instruct-fp8-fast';
  }
  return undefined;
}

/**
 * Resolves a pluggable OpenAI-compatible provider from Cloudflare Pages Secrets,
 * including dual-model failover (AI_MODEL + AI_FALLBACK_MODEL) for Cloudflare Workers AI.
 * Never modifies wrangler.toml; gracefully returns null when no key is configured.
 */
export function resolveAiProvider(env: AiDossierEnv): ResolvedProviderConfig | null {
  const explicitKey = env.AI_API_KEY?.trim();
  const openaiKey = env.OPENAI_API_KEY?.trim();
  const deepseekKey = env.DEEPSEEK_API_KEY?.trim();
  const openrouterKey = env.OPENROUTER_API_KEY?.trim();

  const apiKey = explicitKey || openaiKey || deepseekKey || openrouterKey;
  if (!apiKey) return null;

  let baseUrl = env.AI_API_BASE_URL?.trim() || env.AI_BASE_URL?.trim();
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
  } else if (isCloudflareWorkersAiUrl(baseUrl)) {
    defaultModel = WORKERS_AI_LLAMA_MODEL;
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
  const model = normalizeModelForEndpoint(env.AI_MODEL?.trim() || defaultModel, endpointUrl);

  const explicitFallbackRaw = env.AI_FALLBACK_MODEL?.trim() ?? '';
  const disableAutoFallback = /^(?:none|off|false|disabled)$/i.test(explicitFallbackRaw);
  const explicitFallback =
    explicitFallbackRaw && !disableAutoFallback
      ? normalizeModelForEndpoint(explicitFallbackRaw, endpointUrl)
      : undefined;
  const resolvedFallback = disableAutoFallback
    ? undefined
    : explicitFallback || inferAutoFallbackModel(model, endpointUrl);
  const fallbackModel = resolvedFallback && resolvedFallback !== model ? resolvedFallback : undefined;

  return {
    apiKey,
    endpointUrl,
    model,
    ...(fallbackModel ? { fallbackModel } : {}),
    displayLabel: 'Editorial AI Synthesis',
  };
}

function escapeUnescapedControlCharsInStrings(text: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      out += ch;
      if (inString) escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      out += ch;
      continue;
    }
    if (inString) {
      if (ch === '\n') {
        out += '\\n';
        continue;
      }
      if (ch === '\r') {
        out += '\\r';
        continue;
      }
      if (ch === '\t') {
        out += '\\t';
        continue;
      }
    }
    out += ch;
  }
  return out;
}

function tryParseJsonLenient(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    // Recover from unescaped control characters inside strings or trailing commas emitted by smaller models.
    const sanitized = escapeUnescapedControlCharsInStrings(text).replace(/,\s*([}\]])/g, '$1');
    try {
      return JSON.parse(sanitized);
    } catch {
      return null;
    }
  }
}

/**
 * Strips markdown code fences (closed or unclosed), ignores surrounding preamble/postamble,
 * tolerates trailing commas, unwraps single-element root arrays, and never throws.
 */
export function extractJsonObject(rawText: string): unknown {
  if (typeof rawText !== 'string') return null;
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced
    ? fenced[1].trim()
    : trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  const direct = tryParseJsonLenient(candidate);
  if (direct !== null) {
    if (Array.isArray(direct) && direct.length === 1 && direct[0] && typeof direct[0] === 'object') {
      return direct[0];
    }
    return direct;
  }

  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return tryParseJsonLenient(candidate.slice(firstBrace, lastBrace + 1));
  }

  const firstBracket = candidate.indexOf('[');
  const lastBracket = candidate.lastIndexOf(']');
  if (firstBracket >= 0 && lastBracket > firstBracket) {
    const parsedArr = tryParseJsonLenient(candidate.slice(firstBracket, lastBracket + 1));
    if (
      Array.isArray(parsedArr) &&
      parsedArr.length === 1 &&
      parsedArr[0] &&
      typeof parsedArr[0] === 'object'
    ) {
      return parsedArr[0];
    }
  }

  return null;
}

function extractTextFromContentParts(content: unknown): string | null {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    const parts: string[] = [];
    for (const part of content) {
      if (typeof part === 'string') {
        parts.push(part);
      } else if (part && typeof part === 'object') {
        const record = part as Record<string, unknown>;
        if (typeof record.text === 'string') parts.push(record.text);
        else if (typeof record.content === 'string') parts.push(record.content);
      }
    }
    return parts.length > 0 ? parts.join('\n') : null;
  }
  return null;
}

function extractUpstreamCandidate(payload: unknown): unknown {
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as {
    choices?: Array<{ message?: { content?: unknown } }>;
    result?: { response?: unknown };
  };

  const choiceContent = record.choices?.[0]?.message?.content;
  if (choiceContent !== undefined && choiceContent !== null) {
    if (typeof choiceContent === 'object' && !Array.isArray(choiceContent)) {
      return choiceContent;
    }
    const text = extractTextFromContentParts(choiceContent);
    if (text && text.trim()) {
      return extractJsonObject(text);
    }
  }

  // Fallback for Cloudflare Workers AI native { result: { response } } envelope
  const nativeResponse = record.result?.response;
  if (nativeResponse !== undefined && nativeResponse !== null) {
    if (typeof nativeResponse === 'object' && !Array.isArray(nativeResponse)) {
      return nativeResponse;
    }
    if (typeof nativeResponse === 'string' && nativeResponse.trim()) {
      return extractJsonObject(nativeResponse);
    }
  }

  return null;
}

interface ProviderSynthesisResult {
  dossier: AiRelocationDossier;
  modelUsed: string;
  fallbackModelUsed: boolean;
}

export function resolveDossierMaxTokens(cityCount: number): number {
  if (cityCount <= 1) return 950;
  if (cityCount === 2) return 1150;
  return 1350;
}

async function synthesizeWithProvider(
  input: SanitizedAiDossierInput,
  provider: ResolvedProviderConfig,
): Promise<ProviderSynthesisResult | null> {
  const models = provider.fallbackModel
    ? [provider.model, provider.fallbackModel]
    : [provider.model];
  const locale = normalizeAiLocale(input.locale);
  const systemPrompt = buildAiDossierSystemPrompt(locale);
  const userPrompt = buildAiDossierUserPrompt(input);
  const displayLabel = getProviderDisplayLabel(locale);
  const maxTokens = resolveDossierMaxTokens(input.topCities.length);
  const totalBudgetMs = models.length > 1 ? UPSTREAM_TIMEOUT_MS : SINGLE_MODEL_TIMEOUT_MS;
  const deadline = Date.now() + totalBudgetMs;

  for (let idx = 0; idx < models.length; idx++) {
    const remainingMs = deadline - Date.now();
    if (idx > 0 && remainingMs < MIN_FALLBACK_TIMEOUT_MS) {
      break;
    }
    const attemptTimeoutMs =
      idx === 0 && models.length > 1
        ? Math.min(PRIMARY_ATTEMPT_TIMEOUT_MS, remainingMs)
        : idx > 0
          ? Math.min(SINGLE_MODEL_TIMEOUT_MS, remainingMs)
          : Math.max(1, remainingMs);
    if (attemptTimeoutMs <= 0) break;

    const currentModel = models[idx];
    try {
      const response = await fetch(provider.endpointUrl, {
        method: 'POST',
        signal: AbortSignal.timeout(attemptTimeoutMs),
        headers: {
          Authorization: `Bearer ${provider.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: currentModel,
          temperature: 0.65,
          max_tokens: maxTokens,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });

      if (!response.ok) continue;

      const payload: unknown = await response.json();
      const parsed = extractUpstreamCandidate(payload);
      const validated = validateAiDossierOutput(parsed, input, displayLabel);
      if (validated) {
        return {
          dossier: validated,
          modelUsed: currentModel,
          fallbackModelUsed: idx > 0,
        };
      }
    } catch {
      // Timeout, rate-limit abort, network failure, or malformed JSON: fail over cleanly.
      continue;
    }
  }

  return null;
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
  let modelUsed: string | undefined;
  let fallbackModelUsed = false;

  if (provider) {
    try {
      const result = await synthesizeWithProvider(sanitized, provider);
      if (result) {
        dossier = result.dossier;
        modelUsed = result.modelUsed;
        fallbackModelUsed = result.fallbackModelUsed;
      }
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

  const locale = normalizeAiLocale(sanitized.locale);

  return Response.json(
    {
      ok: true,
      locale,
      zeroPiiEnforced: true,
      fallbackUsed,
      ...(modelUsed ? { modelUsed, fallbackModelUsed } : {}),
      dossier,
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
