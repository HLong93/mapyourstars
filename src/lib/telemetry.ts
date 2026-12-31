import { isScopedNoTelemetryRoute } from './siteEvents';

export type TelemetryValue = string | number | boolean;
export type TelemetryProps = Record<string, TelemetryValue>;

type TelemetryWindow = Window & {
  gtag?: (...args: unknown[]) => void;
  doNotTrack?: string;
  __SHIPSITE_ANALYTICS_CONSENT__?: boolean;
  __shipsiteAnalyticsConsent?: boolean;
};

const BLOCKED_KEY_RE =
  /email|birth|dob|date|time|place|city|lat|lon|coord|name|partner|phone|token|secret|hash|query|url/i;
const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const DATE_RE = /\b(?:19|20)\d{2}[-/.](?:0?[1-9]|1[0-2])[-/.](?:0?[1-9]|[12]\d|3[01])\b/g;
const EVENT_NAME_RE = /^[a-z][a-z0-9_]{1,47}$/;

let errorListenersInstalled = false;
let anonymousPageId = '';

function readPostHogConfig(): { apiKey: string; host: string } {
  const rawKey = import.meta.env.VITE_POSTHOG_KEY;
  const rawHost = import.meta.env.VITE_POSTHOG_HOST;
  return {
    apiKey: typeof rawKey === 'string' ? rawKey.trim() : '',
    host: typeof rawHost === 'string' && rawHost.trim() ? rawHost.trim() : 'https://us.i.posthog.com',
  };
}

function getAnonymousId(): string {
  if (anonymousPageId) return anonymousPageId;
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = crypto.getRandomValues(new Uint8Array(8));
      anonymousPageId = 'anon_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return anonymousPageId;
    }
  } catch {
    // Fallback below
  }
  anonymousPageId = 'anon_' + Math.random().toString(16).slice(2, 10);
  return anonymousPageId;
}

function privacyBlocked(): boolean {
  if (typeof window === 'undefined') return true;
  const win = window as TelemetryWindow;
  if (win.__SHIPSITE_ANALYTICS_CONSENT__ === false || win.__shipsiteAnalyticsConsent === false) {
    return true;
  }
  if (typeof location !== 'undefined') {
    if (isScopedNoTelemetryRoute(location.pathname)) return true;
    if (/(?:^#|[&#])(?:sync|trip|gift)=/.test(location.hash || '')) return true;
  }
  if (typeof navigator !== 'undefined') {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string };
    if (nav.globalPrivacyControl) return true;
    if ([nav.doNotTrack, nav.msDoNotTrack, win.doNotTrack].some((v) => /^(1|yes)$/i.test(String(v ?? '')))) {
      return true;
    }
  }
  return false;
}

export function sanitizeTelemetryText(input: unknown, maxLen = 120): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(EMAIL_RE, '[redacted]')
    .replace(DATE_RE, '[redacted]')
    .replace(/#(?:sync|trip|gift)=[^\s]+/gi, '#[redacted]')
    .replace(/\?[^\s]+/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeTelemetryProps(input?: Record<string, unknown>): TelemetryProps {
  const safe: TelemetryProps = {};
  if (!input) return safe;
  let count = 0;
  for (const [key, value] of Object.entries(input)) {
    if (count >= 16) break;
    if (!/^[a-z][a-z0-9_]{0,39}$/i.test(key) || BLOCKED_KEY_RE.test(key)) continue;
    if (typeof value === 'boolean') {
      safe[key] = value;
      count += 1;
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      safe[key] = value;
      count += 1;
    } else if (typeof value === 'string') {
      const cleaned = sanitizeTelemetryText(value, 80);
      if (cleaned) {
        safe[key] = cleaned;
        count += 1;
      }
    }
  }
  return safe;
}

function sendToPostHog(eventName: string, props: TelemetryProps): void {
  const { apiKey, host: rawHost } = readPostHogConfig();
  if (!apiKey) return;
  if (!/^https:\/\/[a-z0-9.-]+/i.test(rawHost)) return;
  const endpoint = `${rawHost.replace(/\/+$/, '')}/capture/`;

  const payload = JSON.stringify({
    api_key: apiKey,
    event: eventName,
    distinct_id: getAnonymousId(),
    properties: {
      ...props,
      $lib: 'mapyourstars-lite',
      path: typeof location !== 'undefined' ? location.pathname : '/',
    },
    timestamp: new Date().toISOString(),
  });

  try {
    if (typeof fetch === 'function') {
      void fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      }).catch(() => {});
    }
  } catch {
    // Telemetry is strictly best-effort.
  }
}

/**
 * Records a privacy-safe funnel or diagnostic event to GA4 (when present)
 * and optionally PostHog (only when VITE_POSTHOG_KEY is configured).
 */
export function trackTelemetryEvent(name: string, props?: Record<string, unknown>): void {
  if (!EVENT_NAME_RE.test(name) || privacyBlocked()) return;
  const safeProps = sanitizeTelemetryProps(props);

  try {
    const win = window as TelemetryWindow;
    win.gtag?.('event', name, safeProps);
  } catch {
    // Optional GA4 vendor.
  }

  sendToPostHog(name, safeProps);
}

/**
 * Records a sanitized client-side error without transmitting PII or chart inputs.
 */
export function reportClientError(error: unknown, context = 'runtime'): void {
  if (privacyBlocked()) return;
  const errObj = error instanceof Error ? error : null;
  const errorName = sanitizeTelemetryText(errObj?.name || 'Error', 40) || 'Error';
  const message = sanitizeTelemetryText(
    errObj ? errObj.message : typeof error === 'string' ? error : 'Unknown client error',
    120,
  );
  const safeContext = sanitizeTelemetryText(context, 40) || 'runtime';

  trackTelemetryEvent('client_error', {
    error_type: errorName,
    error_message: message || 'unexpected_error',
    context: safeContext,
  });
}

/**
 * Attaches lightweight global error listeners once per page load.
 * Zero network activity unless an error occurs and telemetry is enabled.
 */
export function installErrorTelemetry(): void {
  if (errorListenersInstalled || typeof window === 'undefined') return;
  errorListenersInstalled = true;

  window.addEventListener('error', (event) => {
    reportClientError(event.error ?? event.message, 'window_error');
  });

  window.addEventListener('unhandledrejection', (event) => {
    reportClientError(event.reason, 'unhandled_rejection');
  });
}
