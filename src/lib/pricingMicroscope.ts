// HLO-1442: First-party pricing 5-step micro-funnel & 1-tap exit hesitation survey client.
// Posts directly to /api/events (cookie-free, zero PII, DNT/GPC aware, auto-probes QA/headless).
import { isScopedNoTelemetryRoute } from './siteEvents';

export const PRICING_EVENTS_ENDPOINT = '/api/events';
export const PRICING_EXIT_SURVEY_STORAGE_KEY = 'mys_pricing_exit_survey_v1';
export const EXIT_SURVEY_MIN_DWELL_MS = 15_000;
export const CHECKOUT_CLICK_WINDOW_EVENT = 'mapyourstars:checkout-click';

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

export interface MicroscopeProps {
  sku?: PricingSku;
  surface?: PricingSurface;
  source?: PricingSource;
  provider?: 'waffo';
  reason?: ExitSurveyReason | AuthWallReason;
  site_version_id?: string;
  probe?: 1;
}

export interface MicroscopePayload {
  name: PricingMicroscopeEventName;
  path: string;
  props: MicroscopeProps;
}

export const EXIT_SURVEY_OPTIONS: ReadonlyArray<{
  reason: 'too_expensive' | 'want_sample' | 'no_google_login' | 'just_browsing';
  label: string;
}> = [
  { reason: 'too_expensive', label: 'Price feels high' },
  { reason: 'want_sample', label: 'Want to see a full sample first' },
  { reason: 'no_google_login', label: "Don't want to sign in first" },
  { reason: 'just_browsing', label: 'Just exploring for now' },
];

const VALID_EXIT_REASONS = new Set<string>([
  'too_expensive',
  'want_sample',
  'no_google_login',
  'one_time_only',
  'just_browsing',
]);

const VALID_AUTH_REASONS = new Set<string>([
  'sign_in_prompt',
  'sign_in_cancelled',
  'sign_in_failed',
  'session_expired',
  'google_script_error',
]);

const VALID_SKUS = new Set<string>([
  'personal',
  'couples',
  'circle',
  'personal_birthday',
  'couples_birthday',
  'circle_birthday',
]);

const VALID_SURFACES = new Set<string>([
  'pricing_page',
  'unlock_modal',
  'monograph_veil',
  'monograph_toolbar',
  'honeymoon_pricing',
  'group_trip_pricing',
  'account_checkout',
]);

const VALID_SOURCES = new Set<string>([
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

const VERSION_PATTERN = /^ver_[a-zA-Z0-9_.-]{1,76}$/;
const STATIC_PATH_PATTERN = /^\/(?!\/)[a-zA-Z0-9_./~-]*$/;
const HEADLESS_UA_RE =
  /(headlesschrome|playwright|puppeteer|selenium|webdriver|phantomjs|lighthouse|\bbot\b|crawler|spider|curl\/|wget\/)/i;

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

interface MicroscopeWindow {
  top?: unknown;
  location?: { pathname?: string; hostname?: string; hash?: string };
  navigator?: Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string; webdriver?: boolean };
  doNotTrack?: string;
  __SHIPSITE_ANALYTICS_CONSENT__?: boolean;
  __shipsiteAnalyticsConsent?: boolean;
  __shipsiteConsent?: boolean;
  __shipsiteTest?: boolean;
  __shipsiteOwner?: boolean;
  dispatchEvent?: (event: Event) => boolean;
  sessionStorage?: StorageLike;
}

export function isPrivacyOptedOut(targetWin?: MicroscopeWindow | null): boolean {
  const win = targetWin ?? (typeof window === 'undefined' ? null : (window as unknown as MicroscopeWindow));
  if (!win) return true;
  if (
    win.__SHIPSITE_ANALYTICS_CONSENT__ === false ||
    win.__shipsiteAnalyticsConsent === false ||
    win.__shipsiteConsent === false
  ) {
    return true;
  }
  const nav = win.navigator ?? (typeof navigator === 'undefined' ? undefined : (navigator as MicroscopeWindow['navigator']));
  if (nav?.globalPrivacyControl) return true;
  if ([nav?.doNotTrack, nav?.msDoNotTrack, win.doNotTrack].some((v) => /^(1|yes)$/i.test(String(v ?? '')))) {
    return true;
  }
  const hash = win.location?.hash ?? '';
  if (/(?:^#|[&#])(?:sync|trip|gift)=/.test(hash)) return true;
  return false;
}

export function isAutomatedClient(targetWin?: MicroscopeWindow | null): boolean {
  const win = targetWin ?? (typeof window === 'undefined' ? null : (window as unknown as MicroscopeWindow));
  const nav = win?.navigator ?? (typeof navigator === 'undefined' ? undefined : (navigator as MicroscopeWindow['navigator']));
  if (nav?.webdriver) return true;
  const ua = nav?.userAgent ?? '';
  if (ua && HEADLESS_UA_RE.test(ua)) return true;
  const host = (win?.location?.hostname ?? '').toLowerCase();
  if (host && host !== 'mapyourstars.com' && host !== 'www.mapyourstars.com') return true;
  return false;
}

export function canEmitPricingMicroscope(path?: string, targetWin?: MicroscopeWindow | null): boolean {
  const win = targetWin ?? (typeof window === 'undefined' ? null : (window as unknown as MicroscopeWindow));
  if (!win) return false;
  if (win.top !== undefined && win.top !== win) return false;
  if (win.__shipsiteTest || win.__shipsiteOwner) return false;
  if (isPrivacyOptedOut(win)) return false;
  const activePath = path ?? win.location?.pathname ?? '/';
  if (isScopedNoTelemetryRoute(activePath)) return false;
  return true;
}

export function sanitizeStaticEventPath(rawPath: string | undefined): string | null {
  if (!rawPath) return '/';
  const cleaned = rawPath.split(/[?#]/, 1)[0];
  if (!cleaned || cleaned.length > 128 || !STATIC_PATH_PATTERN.test(cleaned)) return null;
  if (cleaned.split('/').some((part) => part === '.' || part === '..')) return null;
  return cleaned;
}

export function buildPricingMicroscopePayload(
  name: PricingMicroscopeEventName,
  rawPath: string,
  props: MicroscopeProps = {},
  options: { probe?: boolean; versionId?: string } = {},
): MicroscopePayload | null {
  const path = sanitizeStaticEventPath(rawPath);
  if (!path) return null;

  const clean: MicroscopeProps = {};
  if (typeof props.sku === 'string' && VALID_SKUS.has(props.sku)) {
    clean.sku = props.sku;
  }
  if (typeof props.surface === 'string' && VALID_SURFACES.has(props.surface)) {
    clean.surface = props.surface;
  }
  if (typeof props.source === 'string' && VALID_SOURCES.has(props.source)) {
    clean.source = props.source;
  }
  if (props.provider === 'waffo') {
    clean.provider = 'waffo';
  }

  if (name === 'pricing_exit_survey') {
    if (typeof props.reason !== 'string' || !VALID_EXIT_REASONS.has(props.reason)) return null;
    clean.reason = props.reason;
  } else if (name === 'auth_wall_hit' && typeof props.reason === 'string' && VALID_AUTH_REASONS.has(props.reason)) {
    clean.reason = props.reason;
  }

  const versionCandidate =
    options.versionId ??
    props.site_version_id ??
    (typeof document !== 'undefined' ? document.documentElement?.dataset?.shipsiteVersionId : undefined);
  if (typeof versionCandidate === 'string' && VERSION_PATTERN.test(versionCandidate)) {
    clean.site_version_id = versionCandidate;
  }

  const markProbe = options.probe ?? isAutomatedClient();
  if (markProbe) clean.probe = 1;

  return { name, path, props: clean };
}

export interface EmitMicroscopeOptions {
  path?: string;
  fetchImpl?: typeof fetch;
  allowed?: () => boolean;
  probe?: boolean;
  versionId?: string;
  useBeacon?: boolean;
}

export function emitPricingMicroscope(
  name: PricingMicroscopeEventName,
  props: MicroscopeProps = {},
  options: EmitMicroscopeOptions = {},
): boolean {
  const fallbackPath = typeof window !== 'undefined' ? window.location.pathname || '/' : '/';
  const path = sanitizeStaticEventPath(options.path ?? fallbackPath);
  if (!path) return false;
  const allow = options.allowed ? options.allowed() : canEmitPricingMicroscope(path);
  if (!allow) return false;

  const payload = buildPricingMicroscopePayload(name, path, props, {
    probe: options.probe,
    versionId: options.versionId,
  });
  if (!payload) return false;

  const body = JSON.stringify(payload);
  try {
    if (
      options.useBeacon &&
      typeof navigator !== 'undefined' &&
      typeof navigator.sendBeacon === 'function' &&
      typeof Blob !== 'undefined'
    ) {
      const sent = navigator.sendBeacon(PRICING_EVENTS_ENDPOINT, new Blob([body], { type: 'application/json' }));
      if (sent) return true;
    }
    const send = options.fetchImpl ?? (typeof fetch === 'function' ? fetch : null);
    if (!send) return false;
    void send(PRICING_EVENTS_ENDPOINT, {
      method: 'POST',
      mode: 'same-origin',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body,
    }).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

export function notifyCheckoutIntent(): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new Event(CHECKOUT_CLICK_WINDOW_EVENT));
    }
  } catch {
    // Never interrupt checkout navigation.
  }
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function readConsumed(storage: StorageLike | null): boolean {
  if (!storage) return false;
  try {
    const val = storage.getItem(PRICING_EXIT_SURVEY_STORAGE_KEY);
    return val === 'shown' || val === 'submitted' || val === 'dismissed';
  } catch {
    return false;
  }
}

function writeConsumed(storage: StorageLike | null, value: 'shown' | 'submitted' | 'dismissed'): void {
  if (!storage) return;
  try {
    storage.setItem(PRICING_EXIT_SURVEY_STORAGE_KEY, value);
  } catch {
    // Private/blocked storage falls back cleanly to in-memory per-instance cap.
  }
}

export interface ExitSurveyControllerOptions {
  path: string;
  surface: PricingSurface;
  source: PricingSource;
  sku?: PricingSku;
  minDwellMs?: number;
  storage?: StorageLike | null;
  emit?: typeof emitPricingMicroscope;
}

export interface ExitSurveyState {
  open: boolean;
  submitted: boolean;
  dismissed: boolean;
  consumed: boolean;
  checkoutClicked: boolean;
}

export function createExitSurveyController(options: ExitSurveyControllerOptions) {
  const storage = options.storage === undefined ? getDefaultStorage() : options.storage;
  const minDwellMs = options.minDwellMs ?? EXIT_SURVEY_MIN_DWELL_MS;
  const emit = options.emit ?? emitPricingMicroscope;
  let activeSku: PricingSku | undefined = options.sku;

  let open = false;
  let submitted = false;
  let dismissed = false;
  let checkoutClicked = false;
  let consumed = readConsumed(storage);

  function getState(): ExitSurveyState {
    return { open, submitted, dismissed, consumed, checkoutClicked };
  }

  function setSku(sku: PricingSku | undefined): void {
    activeSku = sku;
  }

  function canTrigger(elapsedMs: number): boolean {
    if (!consumed && readConsumed(storage)) consumed = true;
    return elapsedMs >= minDwellMs && !consumed && !checkoutClicked && !open && !submitted && !dismissed;
  }

  function tryTrigger(elapsedMs: number): boolean {
    if (!canTrigger(elapsedMs)) return false;
    consumed = true;
    open = true;
    writeConsumed(storage, 'shown');
    return true;
  }

  function markCheckoutClicked(): void {
    checkoutClicked = true;
    open = false;
  }

  function dismiss(): void {
    open = false;
    dismissed = true;
    consumed = true;
    writeConsumed(storage, 'dismissed');
  }

  function submit(reason: string): boolean {
    if (!VALID_EXIT_REASONS.has(reason)) return false;
    if (submitted) return false;
    submitted = true;
    consumed = true;
    writeConsumed(storage, 'submitted');
    emit(
      'pricing_exit_survey',
      {
        ...(activeSku ? { sku: activeSku } : {}),
        surface: options.surface,
        source: options.source,
        reason: reason as ExitSurveyReason,
      },
      { path: options.path },
    );
    return true;
  }

  return {
    getState,
    setSku,
    canTrigger,
    tryTrigger,
    markCheckoutClicked,
    dismiss,
    submit,
  };
}

export function shouldTriggerMobileUpwardExit(input: {
  maxScrollY: number;
  currentScrollY: number;
  upwardBurstPx: number;
}): boolean {
  return input.maxScrollY >= 200 && (input.upwardBurstPx >= 120 || input.currentScrollY <= 80);
}
