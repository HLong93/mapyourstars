import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, FileText, LockOpen, ShieldCheck, Sparkles, X } from 'lucide-react';
import { reportPosterExport } from '../lib/siteEvents';
import type { DossierTierId } from '../lib/checkout';
import { usePersonalOffer } from '../lib/personalOffer';
import type {
  Angle,
  BirthInput,
  CautionCityResult,
  CityScoreResult,
  CoupleCityScoreResult,
  Planet,
  PlanetaryLine,
  RelocatedChartResult,
  SolarTerminatorResult,
  TimezoneResolution,
  ZodiacSign,
} from '../engine/types';
import {
  normalizePosterEdition,
  preloadPosterGeoAssets,
  renderObservatoryPoster,
  type CanonicalPosterEdition,
  type PosterEdition,
  type PosterLifeMapEntry,
} from './posterRenderer';
import {
  DEFAULT_BOARDING_INSCRIPTION,
  DEFAULT_COUPLES_CARD_INSCRIPTION,
  DEFAULT_PARTNER_TRAVELER_ALIAS,
  DEFAULT_PASSPORT_INSCRIPTION,
  DEFAULT_PRIMARY_TRAVELER_ALIAS,
  DEFAULT_SOLO_CARD_INSCRIPTION,
  PUBLIC_BRAND_DOMAIN,
  SAFE_PUBLIC_INSCRIPTIONS,
  extractCorePlanetaryHighlights,
  resolvePosterMonographUpsell,
  sanitizePublicCardInscription,
  sanitizePublicTravelerLabel,
} from './posterPrivacy';

export type { CanonicalPosterEdition, PosterEdition, PosterLifeMapEntry } from './posterRenderer';

export interface PosterExportModalProps {
  open: boolean;
  onClose: () => void;
  defaultTitle: string;
  birthInput: BirthInput;
  timezone: TimezoneResolution;
  lines: PlanetaryLine[];
  visiblePlanets: ReadonlySet<Planet>;
  visibleAngles: ReadonlySet<Angle>;
  topCities: CityScoreResult[];
  couplesMode: boolean;
  partnerInput?: BirthInput;
  partnerLines?: PlanetaryLine[];
  topCoupleCities?: CoupleCityScoreResult[];
  // V2 additive optional props
  initialEdition?: PosterEdition;
  initialCityId?: string | null;
  theme?: 'nocturne' | 'parchment';
  solarTerminator?: SolarTerminatorResult | null;
  relocatedChart?: RelocatedChartResult | null;
  nightLights?: [number, number, number][];
  // V5 additive optional props
  cautionCities?: CautionCityResult[];
  lifeMapEntries?: PosterLifeMapEntry[];
  natalRisingSign?: ZodiacSign;
  partnerLabel?: string;
  primaryLabel?: string;
  // HLO-702 conversion handoff (non-blocking, verified against live entitlements)
  isUnlocked?: boolean;
  onOpenUnlock?: (tier?: DossierTierId) => void;
  onOpenMonograph?: (chapter?: number) => void;
}

const EDITION_META: {
  id: CanonicalPosterEdition;
  numeral: string;
  title: string;
  note: string;
}[] = [
  {
    id: 'nocturne',
    numeral: 'I',
    title: 'Sky & Top Cities',
    note: 'Core Sun / Venus / Jupiter lines, top 3 cities & crucible note',
  },
  {
    id: 'boarding',
    numeral: 'II',
    title: 'Relocated Alter-Ego Pass',
    note: 'First-class rising shift ticket with engraved zodiac seal',
  },
  {
    id: 'atelier',
    numeral: 'III',
    title: 'My Celestial Passport',
    note: '3D arc globe & stamped public destination seals',
  },
  {
    id: 'couples',
    numeral: 'IV',
    title: 'Where Our Stars Collide',
    note: 'Dual-arc harmony, Echo Planet & skip-together callout',
  },
];

const MODAL_CSS = `
  .mys-pm-preview-col {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .mys-pm-preview-wrap {
    position: relative;
  }
  .mys-pm-rendering {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(5, 9, 20, 0.72);
    color: var(--brass, #E0BE78);
    font-family: "Azeret Mono", ui-monospace, monospace;
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    pointer-events: none;
  }
  .mys-pm-privacy {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    padding: 9px 11px;
    border: 1px solid var(--border-brass, rgba(224, 190, 120, 0.28));
    background: var(--bg-input, rgba(8, 13, 24, 0.6));
    border-radius: var(--radius-xs, 5px);
  }
  .mys-pm-privacy__icon {
    color: var(--tone-stable, #7ec4a8);
    flex-shrink: 0;
    margin-top: 1px;
  }
  .mys-pm-privacy__title {
    display: block;
    font-size: 12px;
    font-weight: 600;
    color: var(--ink-primary, #F3EDE1);
    line-height: 1.25;
  }
  .mys-pm-privacy__hint {
    display: block;
    font-size: 11px;
    color: var(--ink-muted, #9BA9C2);
    line-height: 1.38;
    margin-top: 2px;
  }
  .mys-pm-controls-col {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
  }
  .mys-pm-actions {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .mys-pm-download-btn {
    width: 100%;
    min-height: 44px;
    font-size: 13.5px;
    font-weight: 600;
  }
  .mys-pm-actions-secondary {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
    gap: 8px;
  }
  .mys-pm-channels {
    margin: 0;
    font-size: 11.5px;
    color: var(--ink-muted, #9BA9C2);
    line-height: 1.4;
  }
  .mys-pm-feedback {
    margin: 0;
    font-size: 11.5px;
    color: var(--brass, #E0BE78);
    line-height: 1.35;
  }
  .mys-pm-editions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 7px;
  }
  .mys-pm-edition-btn {
    text-align: left;
    padding: 9px 10px;
    background: var(--bg-input, rgba(8, 13, 24, 0.72));
    border: 1px solid var(--border-subtle, rgba(155, 169, 194, 0.22));
    color: var(--ink-primary, #F3EDE1);
    cursor: pointer;
    border-radius: var(--radius-xs, 5px);
    transition: border-color 0.16s ease, background-color 0.16s ease;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .mys-pm-edition-btn:hover {
    border-color: var(--border-brass-strong, rgba(224, 190, 120, 0.58));
  }
  .mys-pm-edition-btn[data-active="true"] {
    border-color: var(--brass, #E0BE78);
    background: var(--bg-active, rgba(224, 190, 120, 0.14));
  }
  .mys-pm-edition-btn__head {
    display: flex;
    align-items: baseline;
    gap: 6px;
  }
  .mys-pm-edition-btn__num {
    font-family: "Azeret Mono", ui-monospace, monospace;
    font-size: 10px;
    font-weight: 600;
    color: var(--brass, #E0BE78);
    letter-spacing: 0.06em;
  }
  .mys-pm-edition-btn__title {
    font-size: 12.2px;
    font-weight: 600;
    line-height: 1.25;
  }
  .mys-pm-edition-btn__note {
    font-size: 10.8px;
    color: var(--ink-muted, #9BA9C2);
    line-height: 1.32;
  }
  .mys-pm-callout {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 8px 10px;
    border-radius: var(--radius-xs, 5px);
    border: 1px solid rgba(224, 190, 120, 0.24);
    background: rgba(224, 190, 120, 0.06);
    font-size: 11.5px;
    color: var(--ink-muted, #9BA9C2);
    line-height: 1.4;
  }
  .mys-pm-field-grid {
    display: grid;
    grid-template-columns: 1.15fr 1fr;
    gap: 10px;
    align-items: end;
  }
  .mys-pm-redaction-note {
    margin: 4px 0 0;
    font-size: 11px;
    color: var(--tone-stable, #7ec4a8);
    line-height: 1.35;
  }
  .mys-pm-safe-alias {
    display: flex;
    align-items: center;
    min-height: 36px;
    padding: 0 11px;
    border-radius: var(--radius-xs, 5px);
    border: 1px solid var(--border-subtle, rgba(155, 169, 194, 0.22));
    background: var(--bg-input, rgba(8, 13, 24, 0.72));
    font-family: "Azeret Mono", ui-monospace, monospace;
    font-size: 12px;
    font-weight: 500;
    color: var(--ink-primary, #F3EDE1);
    letter-spacing: 0.04em;
  }
  .mys-pm-upsell {
    margin-top: 2px;
    padding: 12px 13px;
    border-radius: var(--radius-sm, 9px);
    border: 1px solid var(--border-brass, rgba(224, 190, 120, 0.28));
    background: var(--bg-surface-luxe, rgba(16, 25, 46, 0.72));
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .mys-pm-upsell__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .mys-pm-upsell__eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    font-weight: 600;
    color: var(--brass, #E0BE78);
  }
  .mys-pm-upsell__price {
    font-family: "Azeret Mono", ui-monospace, monospace;
    font-size: 11px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 999px;
    border: 1px solid var(--border-brass-strong, rgba(224, 190, 120, 0.48));
    color: var(--brass, #E0BE78);
    background: var(--bg-active, rgba(224, 190, 120, 0.12));
  }
  .mys-pm-upsell__title {
    margin: 0;
    font-family: var(--font-serif, Georgia, serif);
    font-size: 16.5px;
    font-weight: 500;
    line-height: 1.25;
    color: var(--ink-primary, #F7F1E6);
  }
  .mys-pm-upsell__desc {
    margin: 0;
    font-size: 12px;
    line-height: 1.46;
    color: var(--ink-secondary, #D2DAE7);
  }
  .mys-pm-upsell__actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    padding-top: 2px;
  }
  .mys-pm-upsell__cta {
    border-color: var(--border-brass-strong, rgba(224, 190, 120, 0.54));
    color: var(--ink-primary, #F7F1E6);
    background: var(--bg-active, rgba(224, 190, 120, 0.14));
  }
  .mys-pm-upsell__cta:hover {
    border-color: var(--brass, #E0BE78);
    background: rgba(224, 190, 120, 0.22);
  }
  @media (max-width: 768px) {
    .mys-pm-preview-col {
      align-items: center;
    }
    .mys-pm-preview-wrap {
      max-width: 224px;
      margin-inline: auto;
    }
    .mys-pm-privacy {
      width: 100%;
    }
    .mys-pm-field-grid {
      grid-template-columns: 1fr;
    }
  }
  @media (max-width: 520px) {
    .mys-pm-editions {
      grid-template-columns: 1fr;
    }
    .mys-pm-upsell__actions {
      flex-direction: column;
      align-items: stretch;
    }
    .mys-pm-upsell__cta {
      width: 100%;
      justify-content: center;
    }
  }
`;

function ShareGlyph({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
      <polyline points="16 6 12 2 8 6" />
      <line x1="12" y1="2" x2="12" y2="15" />
    </svg>
  );
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } else {
      resolve(null);
    }
  });
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return candidates.filter((el) => {
    if (el.hasAttribute('disabled') || el.getAttribute('aria-hidden') === 'true') return false;
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
    }
    return true;
  });
}

function getFallbackInscription(edition: CanonicalPosterEdition): string {
  if (edition === 'boarding') return DEFAULT_BOARDING_INSCRIPTION;
  if (edition === 'atelier') return DEFAULT_PASSPORT_INSCRIPTION;
  if (edition === 'couples') return DEFAULT_COUPLES_CARD_INSCRIPTION;
  return DEFAULT_SOLO_CARD_INSCRIPTION;
}

const EDITION_INSCRIPTION_THEMES = SAFE_PUBLIC_INSCRIPTIONS.filter(
  (label) => label !== DEFAULT_COUPLES_CARD_INSCRIPTION,
);

export function PosterExportModal({
  open,
  onClose,
  defaultTitle,
  birthInput,
  timezone,
  lines,
  visiblePlanets,
  visibleAngles,
  topCities,
  couplesMode,
  partnerInput,
  partnerLines,
  topCoupleCities,
  initialEdition = 'nocturne',
  initialCityId = null,
  theme = 'nocturne',
  solarTerminator = null,
  relocatedChart = null,
  nightLights,
  cautionCities,
  lifeMapEntries,
  natalRisingSign,
  partnerLabel,
  primaryLabel,
  isUnlocked = false,
  onOpenUnlock,
  onOpenMonograph,
}: PosterExportModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderSeqRef = useRef(0);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const skipFocusRestoreRef = useRef(false);

  const [edition, setEdition] = useState<CanonicalPosterEdition>(() =>
    normalizePosterEdition(initialEdition),
  );
  // Empty string means "use the active edition's fixed safe default inscription".
  const [selectedInscription, setSelectedInscription] = useState<string>(() => {
    const normalized = (defaultTitle ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
    const matched = EDITION_INSCRIPTION_THEMES.find(
      (option) => option.toLowerCase() === normalized,
    );
    return matched && matched !== DEFAULT_SOLO_CARD_INSCRIPTION ? matched : '';
  });
  const [useAllLines, setUseAllLines] = useState(true);
  const [selectedCityId, setSelectedCityId] = useState<string>('');
  const [isRendering, setIsRendering] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [copiedState, setCopiedState] = useState<'idle' | 'copied' | 'fallback'>('idle');
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const personalOffer = usePersonalOffer(isUnlocked);

  const upsell = useMemo(
    () =>
      resolvePosterMonographUpsell({
        personalOffer,
        isUnlocked,
        hasMonographPreviewAction: Boolean(onOpenMonograph),
      }),
    [personalOffer, isUnlocked, onOpenMonograph],
  );

  const coreHighlights = useMemo(
    () => extractCorePlanetaryHighlights(topCities, lines, visiblePlanets, useAllLines, 3),
    [topCities, lines, visiblePlanets, useAllLines],
  );

  const sanitizedPreviewInscription = useMemo(
    () =>
      sanitizePublicCardInscription(
        selectedInscription || getFallbackInscription(edition),
        birthInput,
        getFallbackInscription(edition),
        partnerInput,
      ),
    [selectedInscription, birthInput, edition, partnerInput],
  );

  const safePrimaryAlias = useMemo(
    () =>
      sanitizePublicTravelerLabel(
        primaryLabel,
        birthInput,
        DEFAULT_PRIMARY_TRAVELER_ALIAS,
        partnerInput,
      ),
    [primaryLabel, birthInput, partnerInput],
  );

  const safePartnerAlias = useMemo(
    () =>
      sanitizePublicTravelerLabel(
        partnerLabel,
        partnerInput,
        DEFAULT_PARTNER_TRAVELER_ALIAS,
        birthInput,
      ),
    [partnerLabel, partnerInput, birthInput],
  );

  const canNativeShare = useMemo(
    () => typeof navigator !== 'undefined' && typeof navigator.share === 'function',
    [],
  );

  const cityChoices = useMemo(() => {
    const curated = topCities.filter((c) => c.city.tier !== 'unfiltered');
    const source = curated.length >= 10 ? curated : topCities;
    const base = source.slice(0, 48);
    if (initialCityId && !base.some((c) => c.city.id === initialCityId)) {
      const hit = topCities.find((c) => c.city.id === initialCityId);
      if (hit) return [hit, ...base];
    }
    return base;
  }, [topCities, initialCityId]);

  useEffect(() => {
    if (open) {
      skipFocusRestoreRef.current = false;
      setEdition(normalizePosterEdition(initialEdition));
      const fallbackId = cityChoices[0]?.city.id ?? topCities[0]?.city.id ?? '';
      setSelectedCityId(initialCityId || fallbackId);
      setShareFeedback(null);
      setCopiedState('idle');
      void preloadPosterGeoAssets();
    }
  }, [open, initialEdition, initialCityId, cityChoices, topCities]);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const dialog = dialogRef.current;
    const activeBeforeOpen =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previouslyFocused =
      activeBeforeOpen && (!dialog || !dialog.contains(activeBeforeOpen))
        ? activeBeforeOpen
        : null;

    if (dialog) {
      const initialTarget = closeButtonRef.current ?? getFocusableElements(dialog)[0] ?? dialog;
      initialTarget.focus({ preventScroll: true });
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;

      const activeDialog = dialogRef.current;
      if (!activeDialog) return;

      const focusables = getFocusableElements(activeDialog);
      if (focusables.length === 0) {
        e.preventDefault();
        activeDialog.focus({ preventScroll: true });
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (e.shiftKey) {
        if (!active || active === first || !activeDialog.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (!active || active === last || !activeDialog.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };

    const onFocusIn = (e: FocusEvent) => {
      const activeDialog = dialogRef.current;
      if (!activeDialog) return;
      const target = e.target as Node | null;
      if (target && !activeDialog.contains(target)) {
        const focusables = getFocusableElements(activeDialog);
        (focusables[0] ?? activeDialog).focus({ preventScroll: true });
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('focusin', onFocusIn, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('focusin', onFocusIn, true);
      if (
        !skipFocusRestoreRef.current &&
        previouslyFocused &&
        previouslyFocused.isConnected
      ) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [open]);

  const boardingCity = useMemo(() => {
    if (selectedCityId) {
      const hit = topCities.find((c) => c.city.id === selectedCityId);
      if (hit) return hit;
    }
    return cityChoices[0] ?? topCities[0] ?? null;
  }, [selectedCityId, topCities, cityChoices]);

  const matchingRelocated =
    boardingCity && initialCityId && boardingCity.city.id === initialCityId
      ? relocatedChart
      : null;

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    let cancelled = false;
    const seq = ++renderSeqRef.current;

    const draw = async () => {
      if (cancelled || !canvasRef.current) return;
      setIsRendering(true);
      try {
        await renderObservatoryPoster(canvasRef.current, {
          edition,
          title: sanitizedPreviewInscription,
          birthInput,
          timezone,
          lines,
          visiblePlanets,
          visibleAngles,
          useAllLines,
          topCities,
          couplesMode,
          partnerInput,
          partnerLines,
          topCoupleCities,
          hideBirthDetails: true,
          boardingCity,
          theme,
          solarTerminator,
          relocatedChart: matchingRelocated,
          nightLights,
          cautionCities,
          lifeMapEntries,
          natalRisingSign,
          partnerLabel: safePartnerAlias,
          primaryLabel: safePrimaryAlias,
        });
      } finally {
        if (!cancelled && seq === renderSeqRef.current) {
          setIsRendering(false);
        }
      }
    };

    void draw();

    // Re-render cleanly once web fonts settle so Bodoni Moda / EB Garamond stay razor-sharp
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready
        .then(() => {
          if (!cancelled && seq === renderSeqRef.current) {
            void draw();
          }
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [
    open,
    edition,
    sanitizedPreviewInscription,
    birthInput,
    timezone,
    lines,
    visiblePlanets,
    visibleAngles,
    useAllLines,
    topCities,
    couplesMode,
    partnerInput,
    partnerLines,
    topCoupleCities,
    boardingCity,
    theme,
    solarTerminator,
    matchingRelocated,
    nightLights,
    cautionCities,
    lifeMapEntries,
    natalRisingSign,
    safePartnerAlias,
    safePrimaryAlias,
  ]);

  if (!open) return null;

  const buildFilename = (): string => {
    const baseName =
      edition === 'boarding' && boardingCity
        ? `${boardingCity.city.name}-alter-ego-pass`
        : edition === 'atelier'
          ? 'mapyourstars-celestial-passport'
          : edition === 'couples'
            ? 'mapyourstars-where-our-stars-collide'
            : 'mapyourstars-sky-share-card';
    const slug = baseName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    return `${slug || 'mapyourstars'}-1080x1920.png`;
  };

  const handleDownload = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const filename = buildFilename();
    const blob = await canvasToPngBlob(canvas);
    const link = document.createElement('a');
    link.download = filename;

    if (blob) {
      const url = URL.createObjectURL(blob);
      link.href = url;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } else {
      link.href = canvas.toDataURL('image/png');
      link.click();
    }

    reportPosterExport();
    setDownloaded(true);
    setShareFeedback(null);
    window.setTimeout(() => setDownloaded(false), 2600);
  };

  const handleCopyImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setShareFeedback(null);

    try {
      const hasClipboardWrite =
        typeof navigator !== 'undefined' &&
        typeof navigator.clipboard?.write === 'function' &&
        typeof ClipboardItem !== 'undefined';

      if (hasClipboardWrite) {
        const blob = await canvasToPngBlob(canvas);
        if (blob) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          reportPosterExport();
          setCopiedState('copied');
          setShareFeedback('Copied 1080×1920 PNG — paste straight into Stories, Pinterest, or X.');
          window.setTimeout(() => setCopiedState('idle'), 2800);
          return;
        }
      }

      const topLineSummary = coreHighlights
        .map((h) => `${h.lineLabel} (${h.cityName})`)
        .join(' · ');
      const fallbackCaption = `My MapYourStars 9:16 Sky Card${
        topLineSummary ? ` — ${topLineSummary}` : ''
      } · ${PUBLIC_BRAND_DOMAIN}`;
      if (typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function') {
        await navigator.clipboard.writeText(fallbackCaption);
      }
      setCopiedState('fallback');
      setShareFeedback('Image clipboard unavailable in this browser — use Download PNG above.');
      window.setTimeout(() => setCopiedState('idle'), 3200);
    } catch {
      setCopiedState('fallback');
      setShareFeedback('Browser blocked image clipboard — use Download 1080×1920 PNG instead.');
      window.setTimeout(() => setCopiedState('idle'), 3200);
    }
  };

  const handleNativeShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !canNativeShare) return;
    setShareFeedback(null);

    const filename = buildFilename();
    const editionLabel = EDITION_META.find((e) => e.id === edition)?.title ?? 'Sky Share Card';
    const shareTitle = `MapYourStars · ${editionLabel}`;
    const shareText =
      edition === 'couples'
        ? `Where our stars collide — zero-PII 9:16 sky card via ${PUBLIC_BRAND_DOMAIN}`
        : `Where my stars come alive — zero-PII 9:16 sky card via ${PUBLIC_BRAND_DOMAIN}`;

    try {
      const blob = await canvasToPngBlob(canvas);
      if (blob && typeof File !== 'undefined') {
        const file = new File([blob], filename, { type: 'image/png' });
        const canShareFiles =
          typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
        if (canShareFiles) {
          await navigator.share({
            title: shareTitle,
            text: shareText,
            files: [file],
          });
          reportPosterExport();
          setShareFeedback('Shared 1080×1920 card.');
          return;
        }
      }

      await navigator.share({
        title: shareTitle,
        text: shareText,
        url: `https://${PUBLIC_BRAND_DOMAIN}`,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setShareFeedback('Could not open native share sheet — use Download PNG above.');
    }
  };

  const handleUpsellPrimary = () => {
    skipFocusRestoreRef.current = true;
    onClose();
    if (upsell.mode === 'owned') {
      onOpenMonograph?.(1);
      return;
    }
    if (upsell.mode === 'neutral') {
      if (onOpenMonograph) {
        onOpenMonograph(1);
        return;
      }
      if (onOpenUnlock) {
        onOpenUnlock('personal');
        return;
      }
    }
    if (onOpenUnlock) {
      onOpenUnlock('personal');
      return;
    }
    if (typeof window !== 'undefined') {
      window.location.assign('/?intent=fresh-start');
    }
  };

  const handleUpsellSecondary = () => {
    skipFocusRestoreRef.current = true;
    onClose();
    onOpenMonograph?.(1);
  };

  const activeEditionMeta = EDITION_META.find((e) => e.id === edition) ?? EDITION_META[0];
  const hasCouplesData = Boolean(topCoupleCities && topCoupleCities.length > 0);
  const editionDefaultInscription = getFallbackInscription(edition);
  const alternateInscriptions = EDITION_INSCRIPTION_THEMES.filter(
    (item) => item !== editionDefaultInscription,
  );
  const inscriptionSelectValue =
    selectedInscription && selectedInscription !== editionDefaultInscription
      ? selectedInscription
      : '';

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <style>{MODAL_CSS}</style>
      <div
        ref={dialogRef}
        className="modal-dialog modal-dialog--poster"
        role="dialog"
        aria-modal="true"
        aria-labelledby="poster-modal-title"
        tabIndex={-1}
      >
        <div className="modal-head">
          <div>
            <h2 id="poster-modal-title" className="modal-head__title">
              Share your 9:16 sky card
            </h2>
            <p className="modal-head__sub">
              1080×1920 lossless PNG · Zero-PII public card for Pinterest, Stories &amp; X
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="btn btn--ghost btn--sm"
            aria-label="Close poster modal"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div className="modal-body obs-scroll">
          <div className="poster-modal-grid">
            <div className="mys-pm-preview-col">
              <div className="poster-preview-frame mys-pm-preview-wrap">
                <canvas
                  ref={canvasRef}
                  aria-label={`Preview of 1080×1920 zero-PII ${activeEditionMeta.title} 9:16 share card`}
                />
                {isRendering && (
                  <div className="mys-pm-rendering" aria-live="polite">
                    Engraving 1080×1920…
                  </div>
                )}
              </div>

              <div
                className="mys-pm-privacy"
                role="status"
                data-zero-pii="true"
                aria-label="Zero-PII protection enabled"
              >
                <ShieldCheck size={16} className="mys-pm-privacy__icon" aria-hidden="true" />
                <div>
                  <span className="mys-pm-privacy__title">Zero-PII share protection</span>
                  <span className="mys-pm-privacy__hint">
                    Birth date, birth time &amp; birthplace coordinates are never printed — only
                    your planetary line themes, top cities &amp; {PUBLIC_BRAND_DOMAIN}.
                  </span>
                </div>
              </div>
            </div>

            <div className="mys-pm-controls-col">
              <div className="mys-pm-actions">
                <button
                  type="button"
                  className="btn btn--brass mys-pm-download-btn"
                  onClick={handleDownload}
                  disabled={isRendering}
                >
                  {downloaded ? <Check size={15} /> : <Download size={15} />}
                  <span>
                    {downloaded ? 'Saved 1080×1920 PNG' : 'Download 9:16 PNG (Free)'}
                  </span>
                </button>

                <div className="mys-pm-actions-secondary">
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={handleCopyImage}
                    disabled={isRendering}
                  >
                    {copiedState === 'copied' ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedState === 'copied' ? 'Image Copied' : 'Copy Image'}</span>
                  </button>

                  {canNativeShare && (
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={handleNativeShare}
                      disabled={isRendering}
                    >
                      <ShareGlyph size={14} />
                      <span>Share</span>
                    </button>
                  )}
                </div>

                <p className="mys-pm-channels">
                  Rendered locally at 1080×1920 px with zero server uploads — sized directly for
                  Pinterest pins, Instagram Stories, and X posts.
                </p>

                {shareFeedback && (
                  <p className="mys-pm-feedback" role="status">
                    {shareFeedback}
                  </p>
                )}
              </div>

              <div className="field">
                <span className="field__label">Card edition</span>
                <div className="mys-pm-editions" role="radiogroup" aria-label="Poster edition">
                  {EDITION_META.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={edition === item.id}
                      data-active={edition === item.id}
                      className="mys-pm-edition-btn"
                      onClick={() => setEdition(item.id)}
                    >
                      <span className="mys-pm-edition-btn__head">
                        <span className="mys-pm-edition-btn__num">{item.numeral}</span>
                        <span className="mys-pm-edition-btn__title">{item.title}</span>
                      </span>
                      <span className="mys-pm-edition-btn__note">{item.note}</span>
                    </button>
                  ))}
                </div>
              </div>

              {edition === 'boarding' && (
                <div className="field">
                  <label className="field__label" htmlFor="poster-city-picker">
                    Destination city
                  </label>
                  <select
                    id="poster-city-picker"
                    className="obs-input"
                    value={selectedCityId}
                    onChange={(e) => setSelectedCityId(e.target.value)}
                  >
                    {cityChoices.map((item, idx) => (
                      <option key={item.city.id} value={item.city.id}>
                        #{idx + 1} {item.city.name}, {item.city.country} ({item.overallScore})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {edition === 'couples' && !hasCouplesData && (
                <div className="mys-pm-callout">
                  <Sparkles
                    size={14}
                    style={{ color: 'var(--brass, #E0BE78)', flexShrink: 0, marginTop: 2 }}
                  />
                  <span>
                    Previewing solo sky. Open the <strong>Together</strong> tab and add a partner or
                    friend to intertwine both charts &amp; Echo Planets live.
                  </span>
                </div>
              )}

              <div className="mys-pm-field-grid">
                {edition === 'couples' ? (
                  <div className="field">
                    <span className="field__label">Traveler labels</span>
                    <div className="mys-pm-safe-alias" data-safe-aliases="true">
                      {safePrimaryAlias} × {safePartnerAlias}
                    </div>
                    <p className="mys-pm-redaction-note">
                      Fixed zero-PII aliases — profile names, dates &amp; coordinates are never
                      printed.
                    </p>
                  </div>
                ) : (
                  <div className="field">
                    <label className="field__label" htmlFor="poster-title-input">
                      {edition === 'boarding'
                        ? 'Pass inscription'
                        : edition === 'atelier'
                          ? 'Passport inscription'
                          : 'Card inscription'}
                    </label>
                    <select
                      id="poster-title-input"
                      className="obs-input"
                      value={inscriptionSelectValue}
                      onChange={(e) => setSelectedInscription(e.target.value)}
                    >
                      <option value="">{editionDefaultInscription} (Default)</option>
                      {alternateInscriptions.map((preset) => (
                        <option key={preset} value={preset}>
                          {preset}
                        </option>
                      ))}
                    </select>
                    <p className="mys-pm-redaction-note">
                      Fixed zero-PII presets — custom profile or birth text is never printed.
                    </p>
                  </div>
                )}

                <div className="field">
                  <span className="field__label">Planetary lines</span>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: 6,
                      marginTop: 4,
                    }}
                  >
                    <button
                      type="button"
                      className={`btn btn--sm ${useAllLines ? 'btn--brass' : ''}`}
                      onClick={() => setUseAllLines(true)}
                    >
                      All 48 lines
                    </button>
                    <button
                      type="button"
                      className={`btn btn--sm ${!useAllLines ? 'btn--brass' : ''}`}
                      onClick={() => setUseAllLines(false)}
                    >
                      Active lens
                    </button>
                  </div>
                </div>
              </div>

              {(onOpenUnlock || onOpenMonograph) && (
                <aside
                  className="mys-pm-upsell"
                  aria-label="Full relocation PDF monograph"
                  data-upsell-mode={upsell.mode}
                >
                  <div className="mys-pm-upsell__head">
                    <span className="mys-pm-upsell__eyebrow">
                      {upsell.mode === 'owned' ? (
                        <LockOpen size={13} aria-hidden="true" />
                      ) : (
                        <FileText size={13} aria-hidden="true" />
                      )}
                      <span>{upsell.badge}</span>
                    </span>
                    {upsell.priceTag && (
                      <span className="mys-pm-upsell__price tabular">{upsell.priceTag}</span>
                    )}
                  </div>

                  <p className="mys-pm-upsell__title">{upsell.title}</p>
                  <p className="mys-pm-upsell__desc">{upsell.description}</p>

                  <div className="mys-pm-upsell__actions">
                    <button
                      type="button"
                      className="btn btn--sm mys-pm-upsell__cta"
                      onClick={handleUpsellPrimary}
                    >
                      <FileText size={13} aria-hidden="true" />
                      <span>{upsell.primaryCta}</span>
                    </button>

                    {upsell.secondaryCta && onOpenMonograph && (
                      <button
                        type="button"
                        className="inline-action"
                        onClick={handleUpsellSecondary}
                      >
                        <span>{upsell.secondaryCta}</span>
                      </button>
                    )}
                  </div>
                </aside>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
