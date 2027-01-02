// HLO-1442: Strict first-party whitelist & zero-PII validator for MapYourStars
// pricing 5-step micro-funnel + 1-tap exit hesitation survey (D1 shipsite_events).
// Never retains email, name, birth details, free text, session IDs, or visitor IPs.

export type PricingMicroscopeEventName =
  | 'pricing_view'
  | 'sample_open'
  | 'checkout_click'
  | 'auth_wall_hit'
  | 'waffo_redirect'
  | 'pricing_exit_survey';

export type ExitSurveyReason =
  | 'too_expensive'
  | 'want_sample'
  | 'no_google_login'
  | 'one_time_only'
  | 'just_browsing';

export type AuthWallReason =
  | 'sign_in_prompt'
  | 'sign_in_cancelled'
  | 'sign_in_failed'
  | 'session_expired'
  | 'google_script_error';

export type PricingSku =
  | 'personal'
  | 'couples'
  | 'circle'
  | 'personal_birthday'
  | 'couples_birthday'
  | 'circle_birthday';

export type PricingSurface =
  | 'pricing_page'
  | 'unlock_modal'
  | 'monograph_veil'
  | 'monograph_toolbar'
  | 'honeymoon_pricing'
  | 'group_trip_pricing'
  | 'account_checkout';

export type PricingSource =
  | 'pricing_page'
  | 'pricing_exit_bubble'
  | 'unlock_modal'
  | 'unlock_modal_exit_bubble'
  | 'monograph_veil'
  | 'monograph_veil_exit_bubble'
  | 'monograph_toolbar'
  | 'sample_cta'
  | 'honeymoon_pricing'
  | 'group_trip_pricing'
  | 'account_checkout';

export interface MicroscopeEnv {
  SHIPSITE_VERSION_ID?: string;
  CF_PAGES_COMMIT_SHA?: string;
  SHIPSITE_ENVIRONMENT?: string;
}

export type MicroscopeProps = Record<string, string | number | boolean>;

export const PRICING_MICROSCOPE_EVENTS: ReadonlySet<string> = new Set<PricingMicroscopeEventName>([
  'pricing_view',
  'sample_open',
  'checkout_click',
  'auth_wall_hit',
  'waffo_redirect',
  'pricing_exit_survey',
]);

export const EXIT_SURVEY_REASONS: ReadonlySet<string> = new Set<ExitSurveyReason>([
  'too_expensive',
  'want_sample',
  'no_google_login',
  'one_time_only',
  'just_browsing',
]);

export const AUTH_WALL_REASONS: ReadonlySet<string> = new Set<AuthWallReason>([
  'sign_in_prompt',
  'sign_in_cancelled',
  'sign_in_failed',
  'session_expired',
  'google_script_error',
]);

export const PRICING_SKUS: ReadonlySet<string> = new Set<PricingSku>([
  'personal',
  'couples',
  'circle',
  'personal_birthday',
  'couples_birthday',
  'circle_birthday',
]);

export const PRICING_SURFACES: ReadonlySet<string> = new Set<PricingSurface>([
  'pricing_page',
  'unlock_modal',
  'monograph_veil',
  'monograph_toolbar',
  'honeymoon_pricing',
  'group_trip_pricing',
  'account_checkout',
]);

export const PRICING_SOURCES: ReadonlySet<string> = new Set<PricingSource>([
  'pricing_page',
  'pricing_exit_bubble',
  'unlock_modal',
  'unlock_modal_exit_bubble',
  'monograph_veil',
  'monograph_veil_exit_bubble',
  'monograph_toolbar',
  'sample_cta',
  'honeymoon_pricing',
  'group_trip_pricing',
  'account_checkout',
]);

export const PRICING_PROVIDERS: ReadonlySet<string> = new Set(['waffo']);

export const HEADLESS_UA_RE =
  /(headlesschrome|playwright|puppeteer|selenium|webdriver|phantomjs|lighthouse|\bbot\b|crawler|spider|curl\/|wget\/)/i;

const VERSION_PATTERN = /^ver_[a-zA-Z0-9_.-]{1,76}$/;
const COMMIT_SHA_PATTERN = /^[0-9a-f]{7,40}$/i;
const PATH_PATTERN = /^\/(?!\/)[a-zA-Z0-9_./~-]*$/;
const MAX_MICROSCOPE_PROPS = 16;

export function resolveEnvVersion(env: MicroscopeEnv): string | undefined {
  const explicit = env.SHIPSITE_VERSION_ID?.trim();
  if (explicit && VERSION_PATTERN.test(explicit)) return explicit;
  const sha = env.CF_PAGES_COMMIT_SHA?.trim();
  if (sha && COMMIT_SHA_PATTERN.test(sha)) return `ver_mys_${sha.slice(0, 12).toLowerCase()}`;
  return undefined;
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function isValidStaticPath(path: unknown): path is string {
  if (typeof path !== 'string' || path.length === 0 || path.length > 128) return false;
  if (!PATH_PATTERN.test(path)) return false;
  return !path.split('/').some((part) => part === '.' || part === '..');
}

export function isProbeRequest(
  headers?: Headers | null,
  rawProps?: Record<string, unknown> | null,
  env?: MicroscopeEnv | null,
): boolean {
  if (headers?.has('x-shipsite-qa-visit')) return true;
  if (headers?.get('x-shipsite-probe') === '1') return true;
  const ua = headers?.get('user-agent') || '';
  if (ua && HEADLESS_UA_RE.test(ua)) return true;
  const p = rawProps?.probe;
  if (p === 1 || p === true || (typeof p === 'string' && p.trim() === '1')) return true;
  if (env?.SHIPSITE_ENVIRONMENT === 'preview') return true;
  return false;
}

export type SanitizeMicroscopeResult =
  | { ok: true; props: MicroscopeProps }
  | { ok: false; error: 'invalid_event_name' | 'invalid_path' | 'invalid_reason' | 'invalid_sku' | 'invalid_props' };

export function sanitizePricingMicroscopeEvent(
  name: unknown,
  path: unknown,
  rawProps: unknown,
  headers?: Headers | null,
  env?: MicroscopeEnv | null,
): SanitizeMicroscopeResult {
  if (typeof name !== 'string' || !PRICING_MICROSCOPE_EVENTS.has(name)) {
    return { ok: false, error: 'invalid_event_name' };
  }
  if (!isValidStaticPath(path)) {
    return { ok: false, error: 'invalid_path' };
  }
  if (rawProps !== undefined && rawProps !== null && !isPlainObject(rawProps)) {
    return { ok: false, error: 'invalid_props' };
  }

  const input: Record<string, unknown> = isPlainObject(rawProps) ? rawProps : {};
  if (Object.keys(input).length > MAX_MICROSCOPE_PROPS) {
    return { ok: false, error: 'invalid_props' };
  }

  const props: MicroscopeProps = Object.create(null);

  if (name === 'pricing_exit_survey') {
    if (typeof input.reason !== 'string' || !EXIT_SURVEY_REASONS.has(input.reason)) {
      return { ok: false, error: 'invalid_reason' };
    }
    props.reason = input.reason;
  } else if (name === 'auth_wall_hit' && input.reason !== undefined) {
    if (typeof input.reason !== 'string' || !AUTH_WALL_REASONS.has(input.reason)) {
      return { ok: false, error: 'invalid_reason' };
    }
    props.reason = input.reason;
  }

  if (input.sku !== undefined) {
    if (typeof input.sku !== 'string' || !PRICING_SKUS.has(input.sku)) {
      return { ok: false, error: 'invalid_sku' };
    }
    props.sku = input.sku;
  }

  if (input.surface !== undefined) {
    if (typeof input.surface !== 'string' || !PRICING_SURFACES.has(input.surface)) {
      return { ok: false, error: 'invalid_props' };
    }
    props.surface = input.surface;
  }

  if (input.source !== undefined) {
    if (typeof input.source !== 'string' || !PRICING_SOURCES.has(input.source)) {
      return { ok: false, error: 'invalid_props' };
    }
    props.source = input.source;
  }

  if (input.provider !== undefined) {
    if (typeof input.provider !== 'string' || !PRICING_PROVIDERS.has(input.provider)) {
      return { ok: false, error: 'invalid_props' };
    }
    props.provider = input.provider;
  }

  if (typeof input.site_version_id === 'string' && VERSION_PATTERN.test(input.site_version_id)) {
    props.site_version_id = input.site_version_id;
  } else if (env) {
    const fallbackVersion = resolveEnvVersion(env);
    if (fallbackVersion) props.site_version_id = fallbackVersion;
  }

  if (isProbeRequest(headers, input, env)) {
    props.probe = 1;
  }

  return { ok: true, props };
}
