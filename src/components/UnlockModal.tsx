import { useEffect, useState } from 'react';
import { Check, FileText, LockOpen, ShieldCheck, X } from 'lucide-react';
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
  birthDate: string;
  birthCity: string;
  partnerCity?: string;
}

export function UnlockModal({
  open,
  onClose,
  onOpenSampleReport,
  onDemoUnlock,
  isDemoUnlocked,
  couplesMode,
  birthDate,
  birthCity,
  partnerCity,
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
      <div className="modal-dialog">
        <div className="modal-head">
          <h2 id="unlock-modal-title" className="modal-head__title">
            Full 20-City Relocation Dossier
          </h2>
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
          <p className="modal-intro">
            Your 3D celestial globe, Top 3 curated cities, birthplace reading, relocated chart
            wheel, Life Map, 2-city radar comparison, and birth-time scrubber remain free with no
            account. Unlock ranks #4 through #20 with a single one-time payment—never a
            subscription.
          </p>

          <div className="modal-sample-strip">
            <span>Inspect the exact dossier layout before deciding.</span>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => {
                onClose();
                onOpenSampleReport();
              }}
            >
              <FileText size={13} aria-hidden="true" />
              <span>View Sample Report</span>
            </button>
          </div>

          <div className="tier-ledger">
            {tiers.map((tier) => {
              const isHighlighted =
                (couplesMode && tier.id === 'couples') ||
                (!couplesMode && tier.id === 'personal');
              return (
                <section
                  key={tier.id}
                  className={`tier-column ${isHighlighted ? 'tier-column--featured' : ''}`}
                >
                  <div className="tier-column__head">
                    <h3 className="tier-column__title">{tier.name}</h3>
                    <div className="tier-column__price tabular">
                      <span>{tier.priceDisplay}</span>
                      <span className="tier-column__cadence">{tier.cadence}</span>
                    </div>
                    {tier.variantNote && (
                      <div className="tier-column__note">{tier.variantNote}</div>
                    )}
                  </div>
                  <p className="tier-column__desc">{tier.description}</p>
                  <ul className="tier-column__list">
                    {tier.features.map((feat) => (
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
                      : `Unlock Dossier (${tier.priceDisplay})`}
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
              <ShieldCheck size={14} className="accent-icon" aria-hidden="true" />
              All VSOP87 astronomical math runs locally in your browser; birth times are never sent
              to a server.
            </span>
            {config.isLiveConfigured ? (
              <span className="modal-foot-trust__status">
                <Check size={13} aria-hidden="true" />
                Hosted checkout via {config.providerLabel}
              </span>
            ) : (
              <span className="modal-foot-trust__provider">
                Supports Waffo, PayPal, or Creem
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
