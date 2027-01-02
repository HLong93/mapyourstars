import {useBilling, checkout, refreshBilling} from '../billing';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  Check,
  FileText,
  LockOpen,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Ticket,
  X,
} from 'lucide-react';
import type { ChartSignature, TimingHighlight } from '../engine/types';
import { PLANET_COLORS, PLANET_GLYPHS } from '../data/interpretations';
import {
  BIRTHDAY_ADDON,
  formatPriceCents,
  getCheckoutConfig,
  getPricingTiers,
  saveUnlockState,
  startCheckout,
  type CheckoutResult,
  type DossierTierId,
} from '../lib/checkout';
import {
  emitPricingMicroscope,
  notifyCheckoutIntent,
  type PricingSku,
} from '../lib/pricingMicroscope';
import { PricingExitSurvey } from './PricingExitSurvey';

export interface UnlockModalProps {
  prepareCheckout?: () => void;
  onEnterDetails: () => void;
  open: boolean;
  onClose: () => void;
  onOpenSampleReport: () => void;
  onDemoUnlock: () => void;
  isDemoUnlocked: boolean;
  couplesMode: boolean;
  chartLabel?: string;
  birthDate: string;
  birthCity: string;
  partnerCity?: string;
  topScore?: number;
  topCityName?: string;
  chartSignature?: ChartSignature | null;
  timingHighlights?: TimingHighlight[];
  initialTier?: DossierTierId;
  onOpenFreeChapter?: () => void;
  onDemoUnlockWithTier?: (tier: DossierTierId, birthdayAddon: boolean) => void;
  onOpenGiftLink?: () => void;
  unlockedTier?: DossierTierId | null;
}

function MonographScoreSeal({ score }: { score: number }) {
  const gradId = useId();
  const size = 44;
  const stroke = 2.2;
  const radius = (size - stroke * 2 - 4) / 2;
  const circ = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circ * (1 - clamped / 100);

  return (
    <div className="mys-unlock-seal" aria-label={`Top match score ${clamped} out of 100`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f5dea8" />
            <stop offset="52%" stopColor="#ddb76c" />
            <stop offset="100%" stopColor="#b2873e" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius + 2.4}
          fill="none"
          stroke="rgba(232, 198, 128, 0.24)"
          strokeWidth="0.7"
          strokeDasharray="1.5 2.6"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(232, 198, 128, 0.16)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="mys-unlock-seal__num tabular">{clamped}</span>
    </div>
  );
}

const UNLOCK_MODAL_STYLES = `
.mys-unlock-dialog {
  width: 100%;
  max-width: 940px;
  max-height: calc(100dvh - 24px);
  display: flex;
  flex-direction: column;
  background-color: var(--bg-panel-solid);
  background-image: var(--surface-sheen);
  border: 1px solid var(--border-brass-strong);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-modal), var(--glass-specular-strong);
  overflow: hidden;
}

.mys-unlock-head {
  flex-shrink: 0;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 15px 22px 13px;
  border-bottom: 0.5px solid var(--border-brass);
  background: var(--bg-panel-solid);
}

.mys-unlock-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--brass);
  margin-bottom: 4px;
}

.mys-unlock-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 500;
  line-height: 1.14;
  letter-spacing: -0.02em;
  color: var(--ink-primary);
}

.mys-unlock-sub {
  margin: 4px 0 0;
  font-family: var(--font-serif);
  font-style: italic;
  font-size: 14.5px;
  line-height: 1.38;
  color: var(--ink-secondary);
}

.mys-unlock-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 22px 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.mys-unlock-anchor {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  padding: 11px 14px;
  background: var(--bg-surface-luxe);
  border: 0.5px solid var(--border-brass-hairline);
  border-left: 2px solid var(--brass);
  border-radius: var(--radius-sm);
}

.mys-unlock-anchor__text {
  margin: 0;
  flex: 1 1 320px;
  font-size: 12.6px;
  line-height: 1.5;
  color: var(--ink-secondary);
}

.mys-unlock-anchor__text strong {
  color: var(--ink-primary);
  font-weight: 600;
}

.mys-unlock-anchor__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.mys-unlock-tiers {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  align-items: stretch;
}

.mys-tier-card {
  position: relative;
  display: flex;
  flex-direction: column;
  text-align: left;
  padding: 14px 15px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--ink-primary);
  cursor: pointer;
  transition: border-color 180ms var(--ease-luxury), background-color 180ms var(--ease-luxury),
    transform 180ms var(--ease-luxury), box-shadow 180ms var(--ease-luxury);
}

.mys-tier-card:hover {
  border-color: var(--border-brass-strong);
  transform: translateY(-1px);
}

.mys-tier-card--selected {
  border-color: var(--brass);
  background: var(--lead-card-bg);
  box-shadow: 0 0 0 1px var(--brass), var(--shadow-card);
}

.mys-tier-card__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.mys-tier-card__radio {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 1.5px solid var(--border-brass-strong);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2px;
  color: var(--accent-btn-ink);
  transition: background-color 150ms ease, border-color 150ms ease;
}

.mys-tier-card--selected .mys-tier-card__radio {
  background: var(--brass);
  border-color: var(--brass);
}

.mys-tier-card__badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  background: var(--accent-btn-bg);
  color: var(--accent-btn-ink);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  margin-bottom: 6px;
}

.mys-tier-card__name {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 17.5px;
  font-weight: 500;
  line-height: 1.2;
  color: var(--ink-primary);
}

.mys-tier-card__price-row {
  margin-top: 6px;
  display: flex;
  align-items: baseline;
  gap: 7px;
  flex-wrap: wrap;
}

.mys-tier-card__price {
  font-family: var(--font-display);
  font-size: 27px;
  font-weight: 500;
  line-height: 1;
  color: var(--brass);
}

.mys-tier-card__cadence {
  font-size: 11px;
  color: var(--ink-muted);
}

.mys-tier-card__variant {
  margin-top: 4px;
  font-size: 10.5px;
  color: var(--brass);
}

.mys-tier-card__desc {
  margin: 8px 0 9px;
  font-size: 12px;
  line-height: 1.44;
  color: var(--ink-secondary);
}

.mys-tier-card__list {
  list-style: none;
  margin: 0;
  padding: 8px 0 0;
  border-top: 0.5px solid var(--border-hairline);
  display: flex;
  flex-direction: column;
  gap: 5px;
  flex: 1;
}

.mys-tier-card__list li {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 11.6px;
  line-height: 1.38;
  color: var(--ink-secondary);
}

.mys-tier-card__check {
  color: var(--brass);
  flex-shrink: 0;
  margin-top: 2px;
}

.mys-tier-card__credit {
  margin-top: 9px;
  padding-top: 7px;
  border-top: 0.5px solid var(--border-hairline);
  font-size: 10.8px;
  color: var(--brass);
}

.mys-addon-row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 11px 14px;
  border-radius: var(--radius-sm);
  border: 0.5px solid var(--border-brass);
  background: var(--bg-surface);
  cursor: pointer;
  transition: border-color 160ms ease, background-color 160ms ease;
}

.mys-addon-row:hover {
  border-color: var(--border-brass-strong);
}

.mys-addon-row--checked {
  background: var(--bg-active);
  border-color: var(--brass);
}

.mys-addon-row__input {
  width: 17px;
  height: 17px;
  margin-top: 2px;
  accent-color: var(--brass);
  cursor: pointer;
  flex-shrink: 0;
}

.mys-addon-row__copy {
  flex: 1;
  min-width: 0;
}

.mys-addon-row__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.mys-addon-row__title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--ink-primary);
}

.mys-addon-row__price {
  font-size: 12px;
  font-weight: 600;
  color: var(--brass);
}

.mys-addon-row__desc {
  margin: 3px 0 0;
  font-size: 11.8px;
  line-height: 1.44;
  color: var(--ink-muted);
}

.mys-unlock-preview-plate {
  padding: 13px 15px;
  border-radius: var(--radius-sm);
  background: var(--monograph-cover-bg);
  border: 1px solid var(--monograph-foil);
  color: #f7f1e6;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.mys-unlock-preview-plate__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.mys-unlock-preview-plate__badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 10.5px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #e4c17a;
}

.mys-unlock-preview-plate__copy {
  margin: 0;
  font-size: 12.6px;
  line-height: 1.5;
  color: rgba(247, 241, 230, 0.88);
}

.mys-unlock-preview-plate__actions {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
}

.mys-unlock-dossier-strip {
  display: grid;
  grid-template-columns: 0.95fr 1.05fr;
  gap: 12px;
  padding: 11px 13px;
  border-radius: var(--radius-sm);
  background: var(--monograph-page-bg);
  border: 0.5px solid var(--border-brass);
}

.mys-unlock-dossier-strip__id {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}

.mys-unlock-seal {
  position: relative;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
}

.mys-unlock-seal__num {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-display);
  font-size: 15.5px;
  font-weight: 500;
  color: var(--brass);
}

.mys-unlock-dossier-strip__owner {
  font-family: var(--font-serif);
  font-size: 16px;
  font-weight: 500;
  color: var(--ink-primary);
  line-height: 1.2;
}

.mys-unlock-dossier-strip__meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--ink-muted);
}

.mys-unlock-dossier-strip__timing {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  border-left: 0.5px solid var(--border-hairline);
  padding-left: 12px;
}

.mys-unlock-dossier-strip__t-head {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 10.5px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--brass);
}

.mys-unlock-dossier-strip__t-item {
  font-size: 11.4px;
  line-height: 1.35;
  color: var(--ink-secondary);
}

.mys-unlock-sticky {
  flex-shrink: 0;
  padding: 12px 22px 13px;
  background: var(--bg-panel-solid);
  border-top: 1px solid var(--border-brass-strong);
  box-shadow: 0 -10px 28px rgba(2, 5, 14, 0.28);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mys-unlock-sticky__main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.mys-unlock-sticky__summary {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.mys-unlock-sticky__tier {
  font-family: var(--font-serif);
  font-size: 15.5px;
  font-weight: 500;
  color: var(--ink-primary);
}

.mys-unlock-sticky__breakdown {
  font-size: 11.2px;
  color: var(--ink-muted);
}

.mys-unlock-sticky__cta {
  min-width: 268px;
  height: 44px;
  font-size: 13.5px;
  font-weight: 600;
}

.mys-unlock-trust {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 11px;
  color: var(--ink-muted);
}

.mys-unlock-trust__triad {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.mys-unlock-trust__status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--tone-stable);
  font-weight: 500;
}

@media (max-width: 820px) {
  .mys-unlock-tiers {
    grid-template-columns: 1fr;
    gap: 10px;
  }

  .mys-unlock-dossier-strip {
    grid-template-columns: 1fr;
  }

  .mys-unlock-dossier-strip__timing {
    border-left: 0;
    border-top: 0.5px solid var(--border-hairline);
    padding-left: 0;
    padding-top: 8px;
  }
}

@media (max-width: 600px) {
  .mys-unlock-dialog {
    max-height: calc(100dvh - 14px);
    border-radius: var(--radius-md);
  }

  .mys-unlock-head {
    padding: 11px 14px 10px;
  }

  .mys-unlock-title {
    font-size: 17.5px;
    line-height: 1.18;
  }

  .mys-unlock-sub {
    font-size: 12.6px;
    margin-top: 2px;
  }

  .mys-unlock-body {
    padding: 11px 14px 14px;
    gap: 10px;
  }

  .mys-unlock-anchor {
    padding: 9px 11px;
    gap: 9px;
  }

  .mys-unlock-anchor__text {
    font-size: 11.8px;
  }

  .mys-tier-card {
    padding: 11px 12px;
  }

  .mys-tier-card__price {
    font-size: 23px;
  }

  .mys-unlock-sticky {
    padding: 10px 14px 11px;
    gap: 6px;
  }

  .mys-unlock-sticky__main {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }

  .mys-unlock-sticky__summary {
    flex-direction: row;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }

  .mys-unlock-sticky__tier {
    font-size: 14px;
  }

  .mys-unlock-sticky__cta {
    width: 100%;
    min-width: 0;
    height: 42px;
  }

  .mys-unlock-trust {
    font-size: 10.3px;
    justify-content: center;
  }
}
`;

export function UnlockModal({
  prepareCheckout,
  onEnterDetails,
  open,
  onClose,
  onOpenSampleReport,
  onDemoUnlock,
  isDemoUnlocked,
  couplesMode,
  chartLabel,
  birthDate,
  birthCity,
  partnerCity,
  topScore = 81,
  topCityName = 'Top Match',
  chartSignature = null,
  timingHighlights = [],
  initialTier,
  onOpenFreeChapter,
  onDemoUnlockWithTier,
  onOpenGiftLink,
  unlockedTier = null,
}: UnlockModalProps) {
  const defaultTier: DossierTierId = initialTier ?? (couplesMode ? 'couples' : 'personal');
  const [selectedTier, setSelectedTier] = useState<DossierTierId>(defaultTier);
  // Strictly unchecked by default — zero dark patterns
  const [includeBirthdayAddon, setIncludeBirthdayAddon] = useState(false);
  const [checkoutFeedback, setCheckoutFeedback] = useState<CheckoutResult | null>(null);
  const previewPanelRef = useRef<HTMLDivElement>(null);
  const modalBodyRef = useRef<HTMLDivElement>(null);
  const pricingViewedRef = useRef(false);

  useEffect(() => {
    if (!open) {
      pricingViewedRef.current = false;
      return;
    }
    setSelectedTier(initialTier ?? (couplesMode ? 'couples' : 'personal'));
    setIncludeBirthdayAddon(false);
    setCheckoutFeedback(null);
    if (!pricingViewedRef.current) {
      pricingViewedRef.current = true;
      emitPricingMicroscope('pricing_view', {
        sku: defaultTier,
        surface: 'unlock_modal',
        source: 'unlock_modal',
      });
    }
  }, [open, initialTier, couplesMode, defaultTier]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const billing = useBilling();
  const config = useMemo(() => getCheckoutConfig(), [open]);
  const tiers = useMemo(() => getPricingTiers(config.priceVariant), [config.priceVariant]);

  if (!open) return null;

  const activeTier = tiers.find((t) => t.id === selectedTier) ?? tiers[0];
  const totalCents = activeTier.priceCents + (includeBirthdayAddon ? BIRTHDAY_ADDON.priceCents : 0);
  const totalDisplay = formatPriceCents(totalCents);
  const paymentSku = selectedTier + (includeBirthdayAddon ? '_birthday' : '');
  const alreadyOwned = billing.access.includes(paymentSku);
  const upgrade = !alreadyOwned && billing.access.length > 0;
  const canPay = billing.products.includes(paymentSku) && !upgrade && !alreadyOwned && !billing.returning;
  const demo = import.meta.env.DEV && !billing.ready;
  const liveOffer = canPay ? selectedTier : undefined;

  const ownerTitle = chartLabel || birthCity || 'Your Birth Sky';
  const powerCount = chartSignature?.powerCityCount ?? 12;
  const cautionCount = chartSignature?.cautionCityCount ?? 10;
  const corridorLabel = chartSignature?.primaryCorridor ?? 'Global Meridian Corridor';

  const handleOpenChapterOneFree = () => {
    emitPricingMicroscope('sample_open', {
      sku: paymentSku as PricingSku,
      surface: 'unlock_modal',
      source: 'unlock_modal',
    });
    onClose();
    if (onOpenFreeChapter) {
      onOpenFreeChapter();
    } else {
      onOpenSampleReport();
    }
  };

  const handleActivateInteractivePreview = () => {
    saveUnlockState({
      unlocked: true,
      tier: selectedTier,
      birthdayAddon: includeBirthdayAddon,
      unlockedAtIso: new Date().toISOString(),
      source: 'preview',
    });
    if (onDemoUnlockWithTier) {
      onDemoUnlockWithTier(selectedTier, includeBirthdayAddon);
    } else {
      onDemoUnlock();
    }
    onClose();
  };

  const handleCommissionClick = () => {
    if (alreadyOwned) { handleOpenChapterOneFree(); return; }
    if (upgrade) {
      window.location.href = 'mailto:hello@mapyourstars.com?subject=' + encodeURIComponent('Upgrade receipt review for ' + paymentSku);
      return;
    }
    if (billing.returning || billing.phase === 'failed') { refreshBilling(); return; }
    if (canPay && !prepareCheckout) { onEnterDetails(); return; }
    if (canPay) {
      notifyCheckoutIntent();
      emitPricingMicroscope(
        'checkout_click',
        {
          sku: paymentSku as PricingSku,
          surface: 'unlock_modal',
          source: 'unlock_modal',
        },
        { useBeacon: true },
      );
      void checkout(paymentSku, prepareCheckout);
      return;
    }
    if (!demo) return;
    notifyCheckoutIntent();
    emitPricingMicroscope('checkout_click', {
      sku: paymentSku as PricingSku,
      surface: 'unlock_modal',
      source: 'unlock_modal',
    });
    const res = startCheckout(selectedTier, {
      birthDate,
      birthCity,
      partnerCity,
      birthdayAddon: includeBirthdayAddon,
    });
    if (res.mode === 'redirect' && res.provider === 'waffo') {
      emitPricingMicroscope('waffo_redirect', {
        sku: paymentSku as PricingSku,
        surface: 'unlock_modal',
        source: 'unlock_modal',
        provider: 'waffo',
      });
    }
    setCheckoutFeedback(res);

    if (res.mode === 'preview') {
      window.setTimeout(() => {
        previewPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 40);
    }
  };

  const ctaLabel =
    selectedTier === 'personal'
      ? `Commission My Monograph — ${totalDisplay}`
      : selectedTier === 'couples'
        ? `Commission Couples Edition — ${totalDisplay}`
        : `Commission Circle 5-Pack — ${totalDisplay}`;

  const showArchivalPreviewPanel =
    demo && (!config.isLiveConfigured || checkoutFeedback?.mode === 'preview');

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unlock-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <style>{UNLOCK_MODAL_STYLES}</style>
      <div
        className="mys-unlock-dialog"
        data-shipsite-paywall={liveOffer ? '' : undefined}
        data-shipsite-moment={liveOffer ? 'result' : undefined}
        data-shipsite-offer={liveOffer}
      >
        {/* Compact Sticky Modal Header */}
        <div className="mys-unlock-head">
          <div style={{ minWidth: 0 }}>
            <div className="mys-unlock-eyebrow mono">
              <Sparkles size={11} aria-hidden="true" />
              <span>Archival Edition · {ownerTitle}</span>
              {isDemoUnlocked && (
                <span>
                  · Active ({unlockedTier ?? 'personal'})
                </span>
              )}
            </div>
            <h2 id="unlock-modal-title" className="mys-unlock-title">
              Your Complete Celestial Monograph is Ready to Bind.
            </h2>
            <p className="mys-unlock-sub">
              30 personalized pages engraved for your birth sky—kept forever, never a subscription.
            </p>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            aria-label="Close monograph commission modal"
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Middle Body */}
        <div ref={modalBodyRef} className="mys-unlock-body obs-scroll">
          {/* Calm Ethical Value Anchor + Flighty "Read Chapter 1 Free" */}
          <div className="mys-unlock-anchor">
            <p className="mys-unlock-anchor__text">
              A private astrocartography session costs <strong>$180–$350</strong>. Commission your
              permanent illustrated edition—computed to exact VSOP87 precision—for one transparent
              payment.
            </p>
            <div className="mys-unlock-anchor__actions">
              <button
                type="button"
                className="btn btn--sm"
                onClick={handleOpenChapterOneFree}
              >
                <FileText size={13} aria-hidden="true" />
                <span>Read Chapter 1 Free</span>
              </button>
              {onOpenGiftLink && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => {
                    onClose();
                    onOpenGiftLink();
                  }}
                >
                  <Ticket size={13} aria-hidden="true" />
                  <span>Gift Link</span>
                </button>
              )}
            </div>
          </div>

          {/* 3-Tier Anti-Subscription One-Time Ladder */}
          <div className="mys-unlock-tiers" role="radiogroup" aria-label="Select monograph edition">
            {tiers.map((tier) => {
              const isSelected = tier.id === selectedTier;
              return (
                <button
                  key={tier.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={`mys-tier-card ${isSelected ? 'mys-tier-card--selected' : ''}`}
                  onClick={() => setSelectedTier(tier.id)}
                >
                  {tier.badge && <span className="mys-tier-card__badge">{tier.badge}</span>}
                  <div className="mys-tier-card__top">
                    <h3 className="mys-tier-card__name">{tier.name}</h3>
                    <span className="mys-tier-card__radio" aria-hidden="true">
                      {isSelected && <Check size={11} strokeWidth={2.6} />}
                    </span>
                  </div>
                  <div className="mys-tier-card__price-row">
                    <span className="mys-tier-card__price tabular">{tier.priceDisplay}</span>
                    <span className="mys-tier-card__cadence">{tier.cadence}</span>
                  </div>
                  {tier.variantNote && (
                    <div className="mys-tier-card__variant mono">{tier.variantNote}</div>
                  )}
                  <p className="mys-tier-card__desc">{tier.description}</p>
                  <ul className="mys-tier-card__list">
                    {tier.features.map((feat) => (
                      <li key={feat}>
                        <Check size={12} className="mys-tier-card__check" aria-hidden="true" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                  {tier.upgradeNote && (
                    <div className="mys-tier-card__credit">{tier.upgradeNote}</div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Optional UNCHECKED Birthday Solar Return Deep Chapter Add-On */}
          <label
            className={`mys-addon-row ${includeBirthdayAddon ? 'mys-addon-row--checked' : ''}`}
            htmlFor="unlock-birthday-addon"
          >
            <input
              id="unlock-birthday-addon"
              type="checkbox"
              className="mys-addon-row__input"
              checked={includeBirthdayAddon}
              onChange={(e) => setIncludeBirthdayAddon(e.target.checked)}
            />
            <div className="mys-addon-row__copy">
              <div className="mys-addon-row__head">
                <span className="mys-addon-row__title">
                  <Sun size={14} className="accent-icon" aria-hidden="true" />
                  <span>Add {BIRTHDAY_ADDON.name}</span>
                </span>
                <span className="mys-addon-row__price mono tabular">
                  {BIRTHDAY_ADDON.priceDisplay} · optional
                </span>
              </div>
              <p className="mys-addon-row__desc">{BIRTHDAY_ADDON.description}</p>
            </div>
          </label>

          {/* Compact Personalized Dossier Spec Strip */}
          <section className="mys-unlock-dossier-strip" aria-label="Your personalized monograph record">
            <div className="mys-unlock-dossier-strip__id">
              <MonographScoreSeal score={topScore} />
              <div style={{ minWidth: 0 }}>
                <div className="mys-unlock-dossier-strip__owner">
                  #1 Sanctuary: {topCityName}
                </div>
                <div className="mys-unlock-dossier-strip__meta mono tabular">
                  {birthDate || 'Custom Sky'}
                  {birthCity ? ` · ${birthCity}` : ''} · {powerCount} Sanctuaries · {cautionCount}{' '}
                  Crucibles
                </div>
                <div className="mys-unlock-dossier-strip__meta">{corridorLabel}</div>
              </div>
            </div>

            <div className="mys-unlock-dossier-strip__timing">
              <div className="mys-unlock-dossier-strip__t-head mono">
                <CalendarClock size={12} aria-hidden="true" />
                <span>2026–2027 Personal Timing Inside</span>
              </div>
              {timingHighlights.length > 0 ? (
                timingHighlights.slice(0, 2).map((item, idx) => (
                  <div
                    key={`${item.quarter}-${item.cityName}-${idx}`}
                    className="mys-unlock-dossier-strip__t-item"
                  >
                    <strong className="mono">{item.quarter}</strong> · {PLANET_GLYPHS[item.planet]}{' '}
                    {PLANET_COLORS[item.planet].label} in {item.cityName}
                  </div>
                ))
              ) : (
                <div className="mys-unlock-dossier-strip__t-item">
                  Month-by-month outer-planet transits, ±15m stability audit &amp; 291-destination
                  rankings ready to bind.
                </div>
              )}
            </div>
          </section>

          {/* Live Redirect Confirmation */}
          {checkoutFeedback?.mode === 'redirect' && (
            <div className="mys-unlock-preview-plate" role="status">
              <div className="mys-unlock-preview-plate__badge mono">
                <Check size={12} aria-hidden="true" />
                <span>Secure {checkoutFeedback.providerLabel} Window Open</span>
              </div>
              <p className="mys-unlock-preview-plate__copy">{checkoutFeedback.message}</p>
            </div>
          )}

          {/* Serene Pre-Launch Instant Archival Preview (ZERO dev error messages!) */}
          {showArchivalPreviewPanel && (
            <div
              ref={previewPanelRef}
              className="mys-unlock-preview-plate"
              role="region"
              aria-label="Instant Archival Preview"
            >
              <div className="mys-unlock-preview-plate__head">
                <span className="mys-unlock-preview-plate__badge mono">
                  <Sparkles size={12} aria-hidden="true" />
                  <span>Instant Archival Preview</span>
                </span>
                <span className="mono" style={{ fontSize: '10.5px', color: 'rgba(244, 220, 166, 0.8)' }}>
                  100% browser-local · Private edition
                </span>
              </div>
              <p className="mys-unlock-preview-plate__copy">
                {checkoutFeedback?.mode === 'preview'
                  ? checkoutFeedback.message
                  : 'Your complete 30-page personalized monograph is already computed locally for your birth sky. Inspect Chapter 1 free or activate the full interactive edition right in your browser.'}
              </p>
              <div className="mys-unlock-preview-plate__actions">
                <button
                  type="button"
                  className="btn btn--brass btn--sm"
                  onClick={handleActivateInteractivePreview}
                >
                  <LockOpen size={13} aria-hidden="true" />
                  <span>
                    {isDemoUnlocked
                      ? `Refresh Full 30-Page Preview (${activeTier.shortName})`
                      : 'Activate Full 30-Page Interactive Preview'}
                  </span>
                </button>
                <button
                  type="button"
                  className="btn btn--sm"
                  style={{
                    borderColor: 'rgba(228, 193, 122, 0.42)',
                    color: '#f7f1e6',
                    background: 'rgba(255, 244, 218, 0.06)',
                  }}
                  onClick={handleOpenChapterOneFree}
                >
                  <FileText size={13} aria-hidden="true" />
                  <span>Read Free Chapter 1</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Bottom Checkout Bar — Always Above the Fold on 390×844 Mobile & Desktop */}
        <div className="mys-unlock-sticky">
          <p className="mys-purchase-info" role="status">
            {upgrade ? 'Already purchased? Email hello@mapyourstars.com with your receipt before upgrading.'
              : billing.returning ? 'Waiting for payment confirmation. Please avoid paying again.'
              : billing.phase === 'failed' ? 'Could not check your access. Try again or contact hello@mapyourstars.com.'
              : alreadyOwned ? 'Included in your current edition.'
              : !prepareCheckout ? 'Add your birth record first so we can prepare the correct edition.'
              : 'This tab keeps chart details for up to two hours to restore your book. Only the product selection goes to checkout.'}
          </p>
          <div className="mys-unlock-sticky__main">
            <div className="mys-unlock-sticky__summary">
              <span className="mys-unlock-sticky__tier">
                {activeTier.shortName} Edition
                {includeBirthdayAddon ? ' + Birthday Map' : ''}
              </span>
              <span className="mys-unlock-sticky__breakdown mono tabular">
                Subtotal: <strong style={{ color: 'var(--brass)' }}>{totalDisplay} USD (before tax)</strong>
                {includeBirthdayAddon
                  ? ` (${activeTier.priceDisplay} + $7 Birthday Solar Return)`
                  : ''}
                {' · Next: Google sign-in → Waffo'}
              </span>
            </div>
            <button
              type="button"
              className="btn btn--brass mys-unlock-sticky__cta"
              data-shipsite-checkout={liveOffer ? '' : undefined}
              data-product={liveOffer}
              data-shipsite-cta={liveOffer ? '' : undefined}
              data-shipsite-moment={liveOffer ? 'result' : undefined}
              data-shipsite-offer={liveOffer}
              disabled={billing.opening || (!canPay && !alreadyOwned && !upgrade && !demo && !billing.returning && billing.phase !== 'failed')} onClick={handleCommissionClick}
            >
              <span>
                {alreadyOwned ? 'Read My Monograph' : upgrade ? 'Email receipt before upgrading'
                  : billing.opening ? 'Opening secure checkout…'
                  : billing.returning || billing.phase === 'failed' ? 'Check again'
                  : canPay && !prepareCheckout ? 'Enter birth details'
                  : canPay ? ctaLabel + ' via Waffo' : demo ? ctaLabel
                  : billing.phase === 'loading' ? 'Checking access…' : 'Checkout unavailable'}
              </span>
            </button>
          </div>

          <a href="/api/pay/account" style={{color:"inherit",textDecoration:"underline"}}>Google account · Restore purchases</a><div className="mys-unlock-trust">
            <span className="mys-unlock-trust__triad">
              <RotateCcw size={12} className="accent-icon" aria-hidden="true" />
              <span>One-time · Never renews · 14-day satisfaction refund · <a href="/terms/#refunds" style={{ color: 'inherit', textDecoration: 'underline' }}>Refund terms</a></span>
            </span>
            <span className="mys-unlock-trust__status">
              <ShieldCheck size={13} aria-hidden="true" />
              <span>
                {canPay ? 'Secure checkout via Waffo' : config.isLiveConfigured
                  ? `Encrypted ${config.providerLabel} checkout`
                  : 'Private local VSOP87 computation'}
              </span>
            </span>
          </div>
        </div>
      </div>
      <PricingExitSurvey
        surface="unlock_modal"
        path="/"
        source="unlock_modal_exit_bubble"
        sku={paymentSku as PricingSku}
        disabled={alreadyOwned || isDemoUnlocked || upgrade}
        placement="modal"
        scrollContainerRef={modalBodyRef}
      />
    </div>
  );
}

export default UnlockModal;
