import { useEffect, useId, useState } from 'react';
import {
  CalendarClock,
  Check,
  FileText,
  LockOpen,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ChartSignature, TimingHighlight } from '../engine/types';
import { PLANET_GLYPHS } from '../data/interpretations';
import {
  getCheckoutConfig,
  getPricingTiers,
  startCheckout,
  type CheckoutResult,
  type DossierTierId,
} from '../lib/checkout';

interface UnlockModalProps {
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
}

function MonographScoreSeal({ score }: { score: number }) {
  const gradId = useId();
  const size = 48;
  const stroke = 2.4;
  const radius = (size - stroke * 2 - 4) / 2;
  const circ = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circ * (1 - clamped / 100);

  return (
    <div className="monograph-seal" aria-label={`Top match score ${clamped} out of 100`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="score-ring__svg">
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
          r={radius + 2.6}
          fill="none"
          stroke="rgba(232, 198, 128, 0.22)"
          strokeWidth="0.7"
          strokeDasharray="1.5 2.8"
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
      <span className="monograph-seal__num tabular">{clamped}</span>
    </div>
  );
}

const EDITION_META: Record<
  DossierTierId,
  { title: string; subtitle: string; bullets: string[] }
> = {
  personal: {
    title: 'Personal Celestial Dossier',
    subtitle: 'Full 24-page illustrated relocation monograph mapped to your birth sky.',
    bullets: [
      'Reveals hidden power cities #04–#20 + Shadow & Caution avoidance map',
      'Personalized 2026–2027 outer-planet timing windows & 5-axis orb ledger',
      '±15m birth-time stability audit + unlimited 1080×1920 gallery posters',
    ],
  },
  couples: {
    title: 'Couples & Shared Horizons Edition',
    subtitle: 'Everything in Personal plus dual-chart harmony for two birth skies.',
    bullets: [
      'Top 20 shared power cities ranked by balanced dual-chart intersection',
      'Partner A vs. B radial scores, Echo Planets & joint caution guidance',
      'Includes both individual 20-city monographs + Couples gallery poster',
    ],
  },
};

export function UnlockModal({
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
}: UnlockModalProps) {
  const [checkoutFeedback, setCheckoutFeedback] = useState<CheckoutResult | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const config = getCheckoutConfig();
  const tiers = getPricingTiers(config.priceVariant);
  const ownerTitle = chartLabel || birthCity || 'Personal Chart';
  const powerCount = chartSignature?.powerCityCount ?? 12;
  const paranCount = chartSignature?.paranCount ?? 18;
  const cautionCount = chartSignature?.cautionCityCount ?? 10;
  const corridorLabel = chartSignature?.primaryCorridor ?? 'Global Meridian Corridor';
  const signatureHeadline = chartSignature?.headline ?? 'Your Bespoke Celestial Monograph';

  const handleSelectTier = (tierId: DossierTierId) => {
    const res = startCheckout(tierId, {
      birthDate,
      birthCity,
      partnerCity,
    });
    setCheckoutFeedback(res);
  };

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
      <div className="modal-dialog modal-dialog--monograph">
        <div className="modal-head">
          <div>
            <h2 id="unlock-modal-title" className="modal-head__title">
              Your 24-Page Illustrated Monograph Dossier
            </h2>
            <p className="modal-head__sub">
              Compiled locally for {ownerTitle} · Single one-time edition, zero subscriptions
            </p>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            aria-label="Close dossier modal"
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body obs-scroll">
          {/* Tactile Two-Page Embossed Monograph Spread Preview */}
          <section className="monograph-spread" aria-label="Personalized monograph preview">
            {/* Left Plate: Foil-Stamped Cover */}
            <div className="monograph-cover">
              <div className="monograph-cover__frame">
                <div className="monograph-cover__top">
                  <svg
                    className="monograph-cover__crest"
                    viewBox="0 0 36 36"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.05"
                    aria-hidden="true"
                  >
                    <circle cx="18" cy="18" r="14.5" strokeOpacity="0.82" />
                    <circle cx="18" cy="18" r="8.8" strokeOpacity="0.44" strokeDasharray="2 2.4" />
                    <ellipse
                      cx="18"
                      cy="18"
                      rx="14.5"
                      ry="5.2"
                      transform="rotate(-24 18 18)"
                      strokeOpacity="0.56"
                    />
                    <path d="M18 2v5M18 29v5M2 18h5M29 18h5" />
                    <circle cx="18" cy="18" r="2.2" fill="currentColor" stroke="none" />
                  </svg>
                  <span className="monograph-cover__edition mono">24-Page Edition</span>
                </div>

                <div className="monograph-cover__identity">
                  <div className="monograph-cover__owner">{ownerTitle}</div>
                  <div className="monograph-cover__headline">{signatureHeadline}</div>
                  <div className="monograph-cover__record mono tabular">
                    {birthDate}
                    {birthCity ? ` · ${birthCity}` : ''}
                  </div>
                </div>

                <div className="monograph-cover__highlight">
                  <MonographScoreSeal score={topScore} />
                  <div className="monograph-cover__highlight-copy">
                    <span className="monograph-cover__highlight-label">Lead Sanctuary</span>
                    <strong className="monograph-cover__highlight-city">{topCityName}</strong>
                    <span className="monograph-cover__corridor">{corridorLabel}</span>
                  </div>
                </div>

                <div className="monograph-cover__stats mono tabular">
                  <div>
                    <strong>{powerCount}</strong>
                    <span>Power cities</span>
                  </div>
                  <div>
                    <strong>{paranCount}</strong>
                    <span>Parans</span>
                  </div>
                  <div>
                    <strong>{cautionCount}</strong>
                    <span>Caution zones</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Plate: Personalized Chapters & Real 2026-2027 Timing Windows */}
            <div className="monograph-page">
              <div className="monograph-page__head-row">
                <div className="monograph-page__head">
                  <FileText size={14} className="accent-icon" aria-hidden="true" />
                  <span>Inside Your Edition</span>
                </div>
                <button
                  type="button"
                  className="inline-action"
                  onClick={() => {
                    onClose();
                    onOpenSampleReport();
                  }}
                >
                  <span>Sample monograph</span>
                </button>
              </div>

              <ol className="monograph-toc">
                <li>
                  <span className="monograph-toc__num mono">I</span>
                  <span>Complete #01–#20 Power City Dossiers &amp; Radial Orbs</span>
                </li>
                <li>
                  <span className="monograph-toc__num mono">II</span>
                  <span>Shadow &amp; Caution Avoidance Map (Saturn · Pluto · Mars)</span>
                </li>
                <li>
                  <span className="monograph-toc__num mono">III</span>
                  <span>Relocated Rising Sign &amp; Paran Latitude Commentary</span>
                </li>
                <li>
                  <span className="monograph-toc__num mono">IV</span>
                  <span>±15m Birth-Time Stability Audit Across All 20 Cities</span>
                </li>
              </ol>

              {timingHighlights.length > 0 && (
                <div className="monograph-timing">
                  <div className="monograph-timing__head">
                    <CalendarClock size={13} className="accent-icon" aria-hidden="true" />
                    <span>Your 2026–2027 Timing Highlights</span>
                  </div>
                  <div className="monograph-timing__list">
                    {timingHighlights.slice(0, 3).map((item, idx) => (
                      <div key={`${item.quarter}-${item.cityName}-${idx}`} className="monograph-timing__row">
                        <div className="monograph-timing__meta">
                          <span className="monograph-timing__q mono">{item.quarter}</span>
                          <span className="monograph-timing__city">
                            {PLANET_GLYPHS[item.planet]} {item.planet} · {item.cityName}
                          </span>
                        </div>
                        <p className="monograph-timing__theme">{item.theme}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Crystal-Clear One-Time Editions (Above-the-Fold at 1440×900 & 1280×800) */}
          <div className="tier-ledger">
            {tiers.map((tier) => {
              const isHighlighted =
                (couplesMode && tier.id === 'couples') ||
                (!couplesMode && tier.id === 'personal');
              const copy = EDITION_META[tier.id];
              return (
                <section
                  key={tier.id}
                  className={`tier-column ${isHighlighted ? 'tier-column--featured' : ''}`}
                >
                  <div className="tier-column__head">
                    <h3 className="tier-column__title">{copy.title}</h3>
                    <div className="tier-column__price tabular">
                      <span>{tier.priceDisplay}</span>
                      <span className="tier-column__cadence">{tier.cadence}</span>
                    </div>
                    {tier.variantNote && (
                      <div className="tier-column__note">{tier.variantNote}</div>
                    )}
                  </div>
                  <p className="tier-column__desc">{copy.subtitle}</p>
                  <ul className="tier-column__list">
                    {copy.bullets.map((feat) => (
                      <li key={feat}>{feat}</li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    className={`btn btn--full ${isHighlighted ? 'btn--brass' : ''}`}
                    onClick={() => handleSelectTier(tier.id)}
                  >
                    {config.isLiveConfigured
                      ? `Continue with ${config.providerLabel} (${tier.priceDisplay})`
                      : `Unlock ${tier.id === 'couples' ? 'Couples' : 'Personal'} Edition (${tier.priceDisplay})`}
                  </button>
                </section>
              );
            })}
          </div>

          {checkoutFeedback && (
            <div className="checkout-notice">
              <p>{checkoutFeedback.message}</p>
              {checkoutFeedback.mode === 'demo' && (
                <div className="checkout-notice__actions">
                  <button
                    type="button"
                    className="btn btn--brass btn--sm"
                    onClick={() => {
                      onDemoUnlock();
                      onClose();
                    }}
                  >
                    <LockOpen size={13} aria-hidden="true" />
                    <span>
                      {isDemoUnlocked
                        ? 'In-browser preview already active'
                        : 'Activate in-browser preview (#4–#20)'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={() => {
                      onClose();
                      onOpenSampleReport();
                    }}
                  >
                    Open Sample Report
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="modal-foot-trust">
            <span className="modal-foot-trust__item">
              <RotateCcw size={13} className="accent-icon" aria-hidden="true" />
              7-day refund guarantee · Zero subscriptions
            </span>
            <span className="modal-foot-trust__item">
              <ShieldCheck size={14} className="accent-icon" aria-hidden="true" />
              100% local VSOP87 astronomy
            </span>
            {config.isLiveConfigured ? (
              <span className="modal-foot-trust__status">
                <Check size={13} aria-hidden="true" />
                Secure checkout via {config.providerLabel}
              </span>
            ) : (
              <span className="modal-foot-trust__provider">
                Supports Waffo, PayPal &amp; Creem
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
