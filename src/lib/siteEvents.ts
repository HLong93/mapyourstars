import type { AppRoute } from '../components/TopBar';
import type { HOMES, LOCALIZED_SUBPAGES } from '../seo/homeLocales';

type PagePath =
  | AppRoute
  | (typeof HOMES)[number]['path']
  | (typeof LOCALIZED_SUBPAGES)[number]['path'];

const analyticsTags = {
  plausible: {
    src: 'https://plausible.shipsolo.io/js/script.js',
    domain: 'mapyourstars.com',
  },
} as const;

type Mode = 'none' | 'aggregate' | 'session';
type Props = Record<string, string | number | boolean>;
type EventName = 'page_view' | 'task_start' | 'task_complete' | 'task_error' | 'export' | 'tool_job';
type NextAction = 'play' | 'download' | 'adjust' | 'retry' | 'another' | 'leave';
type MeasurementWindow = Window & {
  runtimePrivacy?: { analytics?: Mode };
  __shipsiteEvents?: { name: string; path: string; at: string }[];
  plausible?: (name: string, options: { props: Props; u: string }) => void;
  gtag?: (...args: unknown[]) => void;
  clarity?: (...args: unknown[]) => void;
};

const endpoint = '/api/_site/events';
const sessionKey = 'shipsite:analytics-visit';
const CONSENT_STORAGE_KEY = 'analytics-choice-v2';
const COMPARE_TOOL_PATH = '/compare-cities';
const NO_TELEMETRY_CONTENT_PATHS = new Set<string>([
  '/compare-cities/lisbon-vs-tokyo',
  '/compare-cities/tokyo-vs-new-york',
  '/sample-report',
]);

let installed = false;
let consent: boolean | undefined;
let explicitlyBlocked = false;
let currentPath: PagePath | undefined;
let reportedPath: PagePath | undefined;
let firstView = true;
let attemptId = '';
let startedAt: number | undefined;
let hasStarted = false;
let finishedJob: Props | undefined;

export function normalizeAnalyticsPath(path: string | null | undefined): string {
  if (!path) return '';
  const stripped = path.split(/[?#]/, 1)[0].replace(/\/+$/, '');
  return stripped || '/';
}

export function isScopedNoTelemetryRoute(path: string | null | undefined): boolean {
  return NO_TELEMETRY_CONTENT_PATHS.has(normalizeAnalyticsPath(path));
}

export function isCompareToolRoute(path: string | null | undefined): boolean {
  return normalizeAnalyticsPath(path) === COMPARE_TOOL_PATH;
}

function isActiveNoTelemetry(): boolean {
  return isScopedNoTelemetryRoute(location.pathname) || isScopedNoTelemetryRoute(currentPath);
}

function isActiveCompareTool(): boolean {
  return isCompareToolRoute(location.pathname) || isCompareToolRoute(currentPath);
}

function isActiveScopedStrict(): boolean {
  return isActiveNoTelemetry() || isActiveCompareTool();
}

function readStrictStoredConsent(): boolean {
  try {
    return localStorage.getItem(CONSENT_STORAGE_KEY) === 'yes';
  } catch {
    return false;
  }
}

function hasStricterPrivacySignal(): boolean {
  const win = window as MeasurementWindow & {
    doNotTrack?: string;
    __SHIPSITE_ANALYTICS_CONSENT__?: boolean;
    __shipsiteAnalyticsConsent?: boolean;
  };
  const nav = navigator as Navigator & {
    globalPrivacyControl?: boolean;
    msDoNotTrack?: string;
  };
  if (nav.globalPrivacyControl) return true;
  if ([nav.doNotTrack, win.doNotTrack, nav.msDoNotTrack].some((v) => /^(1|yes)$/i.test(String(v ?? '')))) {
    return true;
  }
  if (win.__SHIPSITE_ANALYTICS_CONSENT__ === false || win.__shipsiteAnalyticsConsent === false) {
    return true;
  }
  return false;
}

function mode(): Mode {
  return (window as MeasurementWindow).runtimePrivacy?.analytics ?? 'aggregate';
}

function allowed(): boolean {
  if (!installed || typeof window === 'undefined' || window.location.origin !== 'https://mapyourstars.com') return false;
  // Scoped city-pair guides and sample report emit zero analytics requests in all consent states.
  if (isActiveNoTelemetry()) return false;
  const policy = mode();
  if (isActiveCompareTool()) {
    if (policy === 'none' || hasStricterPrivacySignal() || explicitlyBlocked) return false;
    return consent === true && readStrictStoredConsent();
  }
  const privacy = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (privacy.globalPrivacyControl || navigator.doNotTrack === '1' || consent === false) return false;
  return policy === 'aggregate' || (policy === 'session' && consent === true);
}

function randomId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => n.toString(16).padStart(2, '0')).join('');
}

function sessionId(): string {
  if (mode() !== 'session' || consent !== true) return '';
  try {
    const now = Date.now();
    const saved = sessionStorage.getItem(sessionKey);
    const previous = saved ? JSON.parse(saved) as { sid?: string; at?: number } : null;
    const sid = previous && typeof previous.sid === 'string' && /^[a-f0-9]{16}$/.test(previous.sid) &&
      typeof previous.at === 'number' && previous.at <= now && now - previous.at < 1_800_000
      ? previous.sid : randomId();
    sessionStorage.setItem(sessionKey, JSON.stringify({ sid, at: now }));
    return sid;
  } catch {
    return '';
  }
}

function loadPlausible(): void {
  // Scoped comparison tool, city-pair guides, and sample report never load Plausible.
  if (!allowed() || isActiveScopedStrict()) return;
  const { src, domain } = analyticsTags.plausible;
  if (Array.from(document.scripts).some((script) => script.src === src)) return;
  // The standard script automatically observes the document URL. Do not load it
  // into private invitation documents containing client-only chart fragments.
  if (/(?:^#|[&#])(?:sync|trip|gift)=/.test(location.hash)) return;
  const script = document.createElement("script");
  script.src = src;
  script.defer = true;
  script.setAttribute('data-domain', domain);
  script.referrerPolicy = 'no-referrer';
  document.head.appendChild(script);
}

function entranceProps(): Props {
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (navigation?.type === 'reload') return {};
  let referrer = '';
  if (document.referrer) {
    try {
      referrer = new URL(document.referrer).hostname;
    } catch {
      return {};
    }
    if (referrer === location.hostname) return {};
  }
  const props: Props = { entrance: true };
  if (referrer && referrer.length <= 100) props.referrer = referrer;
  const params = new URLSearchParams(location.search);
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
    const value = params.get(key);
    if (!value || !/^[a-z0-9][a-z0-9_.-]{0,39}$/i.test(value)) continue;
    if (key === 'utm_content' && !/^(?:header|footer|hero|sidebar|nav|inline|banner|button|top|bottom|article|card|cta)(?:[-_][a-z]{1,12})?$/i.test(value)) continue;
    props[key] = value;
  }
  if (mode() === 'session' && consent === true) {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const first = localStorage.getItem('shipsite:analytics-first-day');
      props.returning = Boolean(first && first < today);
      if (!first) localStorage.setItem('shipsite:analytics-first-day', today);
      sessionStorage.setItem('shipsite:analytics-landing', currentPath ?? '/');
    } catch {
      // Storage may be unavailable even after consent.
    }
  }
  return props;
}

function track(name: EventName, props: Props = {}, unloading = false): void {
  if (!allowed() || !currentPath) return;
  const path = currentPath;
  const target = window as MeasurementWindow;
  const compareTool = isCompareToolRoute(path) || isCompareToolRoute(location.pathname);
  const sid = compareTool ? '' : sessionId();
  if (!compareTool && mode() === 'session' && !sid) return;
  const firstParty: Props = compareTool ? {} : { ...props };
  if (sid) {
    attemptId ||= randomId();
    firstParty.attempt_id = attemptId;
  }
  const version = document.documentElement.dataset.shipsiteVersionId;
  if (version && /^[a-zA-Z0-9_.-]{1,80}$/.test(version)) firstParty.site_version_id = version;
  const body = JSON.stringify({ name, path, props: firstParty, sid });
  try {
    (target.__shipsiteEvents ??= []).push({ name, path, at: new Date().toISOString() });
  } catch {
    // A third-party integration must not block the first-party request.
  }
  try {
    const sent = unloading && navigator.sendBeacon?.(endpoint, new Blob([body], { type: 'application/json' }));
    if (!sent) {
      void fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      }).catch(() => {});
    }
  } catch {
    // Measurement is best effort; it must never interrupt the atlas.
  }
  // Scoped routes never forward events to third-party analytics vendors.
  if (compareTool) return;
  // The standard Plausible and GA4 loaders own automatic page views. Never
  // initialize or configure another vendor, or send first-party identifiers.
  if (name !== 'page_view') {
    try { target.gtag?.('event', name, { ...props, page_location: location.origin + path }); } catch { /* optional vendor */ }
    try { target.plausible?.(name, { props: { ...props }, u: location.origin + path }); } catch { /* optional vendor */ }
  }
  try {
    target.clarity?.('event', name);
    target.clarity?.('set', 'funnel_step', name);
  } catch { /* optional vendor */ }
}

function reportView(): void {
  if (!allowed() || !currentPath || currentPath === reportedPath) return;
  reportedPath = currentPath;
  const props = firstView && !isCompareToolRoute(currentPath) ? entranceProps() : {};
  firstView = false;
  track('page_view', props);
}

export function pageView(path: PagePath): void {
  if (currentPath !== undefined && currentPath !== path) {
    finishJob('leave');
    startedAt = undefined;
    firstView = false;
    reportedPath = undefined;
  }
  currentPath = path;
  reportView();
}

export function allowMeasurement(value: boolean): void {
  consent = value;
  if (!value) {
    startedAt = undefined;
    finishedJob = undefined;
    hasStarted = false;
    attemptId = '';
    if (mode() === 'session' && !isActiveScopedStrict()) {
      try {
        sessionStorage.removeItem(sessionKey);
        sessionStorage.removeItem('shipsite:analytics-landing');
        localStorage.removeItem('shipsite:analytics-first-day');
      } catch { /* storage blocked */ }
    }
    return;
  }
  if (isActiveScopedStrict()) {
    // Never load vendors or retroactively backfill prior views when consent changes to yes.
    return;
  }
  loadPlausible();
  reportView();
}

export function installSiteEvents(): void {
  if (installed || typeof window === 'undefined' || location.origin !== 'https://mapyourstars.com') return;
  installed = true;
  // The comparison tool respects an explicit opt-in without measuring unset/declined visits
  // or loading third-party scripts; the three scoped content pages emit zero telemetry.
  if (isCompareToolRoute(location.pathname)) {
    consent = readStrictStoredConsent();
    window.addEventListener('storage', (event) => {
      if (event.key === CONSENT_STORAGE_KEY || event.key === null) {
        const next = event.key === CONSENT_STORAGE_KEY ? event.newValue === 'yes' : readStrictStoredConsent();
        allowMeasurement(next);
      }
    });
  } else if (isScopedNoTelemetryRoute(location.pathname)) {
    consent = false;
  }
  window.addEventListener('shipsite:analytics-consent', (event) => {
    const detail: unknown = (event as CustomEvent<unknown>).detail;
    if (typeof detail === 'boolean') {
      explicitlyBlocked = !detail;
      allowMeasurement(detail);
    }
  });
  window.addEventListener('pagehide', () => finishJob('leave'));
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    if (isActiveNoTelemetry()) return;
    if (isActiveCompareTool()) {
      const active = !explicitlyBlocked && readStrictStoredConsent();
      if (!active) {
        allowMeasurement(false);
        return;
      }
      consent = true;
    }
    firstView = false;
    reportedPath = undefined;
    reportView();
  });
  loadPlausible();
}

/** Only the existing funnel event and route; never send inputs, places or scores. */
export function reportComparison(event: 'task_start' | 'task_complete' | 'task_error'): void {
  if (isCompareToolRoute(currentPath) && allowed()) track(event);
}

export function startAtlasTask(): void {
  if (isActiveScopedStrict() || !allowed() || startedAt !== undefined) return;
  finishJob(finishedJob?.outcome === 'error' ? 'retry' : 'another');
  startedAt = performance.now();
  track('task_start', hasStarted ? { retry: true } : {});
  hasStarted = true;
}

export function finishAtlasTask(reason?: 'timezone_error' | 'no_result' | 'studio_load'): void {
  if (startedAt === undefined) return;
  const ms = Math.max(0, Math.round(performance.now() - startedAt));
  startedAt = undefined;
  if (isActiveScopedStrict() || !allowed()) return;
  finishedJob = reason ? { outcome: 'error', reason, ms, lane: 'device' } : { outcome: 'ok', ms, lane: 'device' };
  if (reason) track('task_error', { reason });
  else track('task_complete');
}

export function finishJob(next: NextAction): void {
  if (!finishedJob) return;
  const job = finishedJob;
  finishedJob = undefined;
  if (isActiveScopedStrict()) return;
  track('tool_job', { ...job, next }, next === 'leave');
}

export function reportPosterExport(): void {
  if (isActiveScopedStrict()) return;
  finishJob('download');
  track('export', { format: 'png' });
}
