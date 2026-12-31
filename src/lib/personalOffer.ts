import { useMemo } from 'react';
import { useBilling } from '../billing';
import {
  formatPriceCents,
  getCheckoutConfig,
  getPricingTiers,
  resolvePriceVariant,
  type CheckoutConfig,
  type PriceVariant,
  type PricingTier,
} from './checkout';

export type PersonalOfferStatus =
  | 'owned'
  | 'standard'
  | 'non-standard'
  | 'unavailable'
  | 'unverified';

export interface BillingSnapshot {
  readonly phase: 'loading' | 'loaded' | 'failed';
  readonly ready: boolean;
  readonly products: readonly string[];
  readonly access: readonly string[];
  readonly returning?: boolean;
}

export interface MonographTierAvailability {
  readonly purchasable: boolean;
  readonly priceDisplay: string | null;
}

export interface MonographOffersView {
  readonly personal: MonographTierAvailability;
  readonly couples: MonographTierAvailability;
}

export interface PersonalOfferOptions {
  readonly billing: BillingSnapshot;
  readonly variant?: PriceVariant;
  readonly checkoutConfig?: Pick<CheckoutConfig, 'isLiveConfigured' | 'urls' | 'priceVariant'>;
  readonly tiers?: readonly PricingTier[];
  /** Allows callers that already know ownership (e.g. legacy prop) to surface owned state. */
  readonly ownsReportOverride?: boolean;
}

export interface PersonalOfferView {
  readonly status: PersonalOfferStatus;
  /**
   * Standard copy "Personal report · $19 one-time" is emitted ONLY when the
   * actual active price matches the standard $19 catalog tier.
   * When price or checkout availability cannot be verified, emits "View Personal options".
   */
  readonly badgeLabel: string;
  /** Short edition price token ("$19", "$14.90", etc.) or null when unverified/unavailable/owned. */
  readonly priceDisplay: string | null;
  readonly ownsPersonal: boolean;
  readonly ctaLabel: 'Open my report' | 'Start my personal map';
  readonly ctaHref: '/?intent=fresh-start';
  readonly reenterNote: string;
}

export const STANDARD_PERSONAL_LABEL = 'Personal report · $19 one-time';
export const FALLBACK_PERSONAL_LABEL = 'View Personal options';
export const OWNED_PERSONAL_LABEL = 'Personal report · Already unlocked';

const STANDARD_PERSONAL_CENTS = 1900;
const STANDARD_COUPLES_CENTS = 2900;

/**
 * Cross-checks src/lib/checkout.ts pricing tiers against the active billing/checkout state
 * so /compare-cities/, /sample-report/, and /compare-cities/{pair}/ always agree on price
 * and entitlement without modifying billing, checkout, or pricing strategy.
 */
export function resolvePersonalOffer({
  billing,
  variant = resolvePriceVariant(),
  checkoutConfig = getCheckoutConfig(),
  tiers = getPricingTiers(variant),
  ownsReportOverride = false,
}: PersonalOfferOptions): PersonalOfferView {
  const ownsPersonal = ownsReportOverride || billing.access.includes('personal');

  if (ownsPersonal) {
    return {
      status: 'owned',
      badgeLabel: OWNED_PERSONAL_LABEL,
      priceDisplay: null,
      ownsPersonal: true,
      ctaLabel: 'Open my report',
      ctaHref: '/?intent=fresh-start',
      reenterNote:
        'Your edition is unlocked on this browser. Enter your birth details again in the atlas to open your personal report.',
    };
  }

  const reenterNote =
    'Birth details stay in your browser and are not carried across pages—enter them again in the atlas to generate your map.';

  // SSR / initial mount / pending / timed-out / failed billing verification:
  // Never advertise a dollar amount until /api/pay/plan has loaded and verified live purchasability.
  if (billing.phase !== 'loaded') {
    return {
      status: 'unverified',
      badgeLabel: FALLBACK_PERSONAL_LABEL,
      priceDisplay: null,
      ownsPersonal: false,
      ctaLabel: 'Start my personal map',
      ctaHref: '/?intent=fresh-start',
      reenterNote,
    };
  }

  const personalTier = tiers.find((tier) => tier.id === 'personal');
  const validTier =
    Boolean(personalTier) &&
    Number.isFinite(personalTier?.priceCents) &&
    (personalTier?.priceCents ?? 0) > 0 &&
    personalTier?.priceDisplay === formatPriceCents(personalTier?.priceCents ?? 0);

  if (!personalTier || !validTier) {
    return {
      status: 'unverified',
      badgeLabel: FALLBACK_PERSONAL_LABEL,
      priceDisplay: null,
      ownsPersonal: false,
      ctaLabel: 'Start my personal map',
      ctaHref: '/?intent=fresh-start',
      reenterNote,
    };
  }

  const isStandardTier =
    variant === 'standard' &&
    personalTier.priceCents === STANDARD_PERSONAL_CENTS &&
    personalTier.priceDisplay === '$19';

  const waffoPersonalActive = billing.ready && billing.products.includes('personal');
  const hostedPersonalActive =
    checkoutConfig.isLiveConfigured && Boolean(checkoutConfig.urls.personal);

  if (!waffoPersonalActive && !hostedPersonalActive) {
    return {
      status: 'unavailable',
      badgeLabel: FALLBACK_PERSONAL_LABEL,
      priceDisplay: null,
      ownsPersonal: false,
      ctaLabel: 'Start my personal map',
      ctaHref: '/?intent=fresh-start',
      reenterNote,
    };
  }

  if (waffoPersonalActive) {
    // Live Waffo catalog uses the fixed $19 (1900 cents) Personal SKU.
    // Only show the standard "$19 one-time" copy when checkout.ts and any hosted config agree.
    const hostedVariantConflict = hostedPersonalActive && checkoutConfig.priceVariant !== 'standard';
    if (isStandardTier && !hostedVariantConflict) {
      return {
        status: 'standard',
        badgeLabel: STANDARD_PERSONAL_LABEL,
        priceDisplay: personalTier.priceDisplay,
        ownsPersonal: false,
        ctaLabel: 'Start my personal map',
        ctaHref: '/?intent=fresh-start',
        reenterNote,
      };
    }
    return {
      status: 'unverified',
      badgeLabel: FALLBACK_PERSONAL_LABEL,
      priceDisplay: null,
      ownsPersonal: false,
      ctaLabel: 'Start my personal map',
      ctaHref: '/?intent=fresh-start',
      reenterNote,
    };
  }

  // Hosted checkout link active independently (e.g. Waffo ready: false).
  if (checkoutConfig.priceVariant !== variant) {
    return {
      status: 'unverified',
      badgeLabel: FALLBACK_PERSONAL_LABEL,
      priceDisplay: null,
      ownsPersonal: false,
      ctaLabel: 'Start my personal map',
      ctaHref: '/?intent=fresh-start',
      reenterNote,
    };
  }

  if (isStandardTier) {
    return {
      status: 'standard',
      badgeLabel: STANDARD_PERSONAL_LABEL,
      priceDisplay: personalTier.priceDisplay,
      ownsPersonal: false,
      ctaLabel: 'Start my personal map',
      ctaHref: '/?intent=fresh-start',
      reenterNote,
    };
  }

  return {
    status: 'non-standard',
    badgeLabel: `Personal report · ${personalTier.priceDisplay} one-time`,
    priceDisplay: personalTier.priceDisplay,
    ownsPersonal: false,
    ctaLabel: 'Start my personal map',
    ctaHref: '/?intent=fresh-start',
    reenterNote,
  };
}

export function usePersonalOffer(ownsReportOverride = false): PersonalOfferView {
  const billing = useBilling();
  return useMemo(
    () =>
      resolvePersonalOffer({
        billing,
        ownsReportOverride,
      }),
    [billing, ownsReportOverride],
  );
}

/**
 * Resolves per-product verified purchasable availability for MonographReader's
 * Personal ($19) and Couples ($29) entries. Reuses resolvePersonalOffer for Personal
 * and applies the identical live /api/pay/plan + catalog verification contract for Couples.
 *
 * Plan pending ('loading'), 404/503 ('failed'), returning, owned, or unavailable SKUs
 * always fail closed with purchasable=false and priceDisplay=null.
 */
export function resolveMonographOffers({
  billing,
  variant = resolvePriceVariant(),
  checkoutConfig = getCheckoutConfig(),
  tiers = getPricingTiers(variant),
  isUnlocked = false,
}: {
  readonly billing: BillingSnapshot;
  readonly variant?: PriceVariant;
  readonly checkoutConfig?: Pick<CheckoutConfig, 'isLiveConfigured' | 'urls' | 'priceVariant'>;
  readonly tiers?: readonly PricingTier[];
  readonly isUnlocked?: boolean;
}): MonographOffersView {
  if (isUnlocked || billing.returning || billing.access.length > 0) {
    return {
      personal: { purchasable: false, priceDisplay: null },
      couples: { purchasable: false, priceDisplay: null },
    };
  }

  const personalOffer = resolvePersonalOffer({
    billing,
    variant,
    checkoutConfig,
    tiers,
    ownsReportOverride: false,
  });
  const personalPurchasable =
    (personalOffer.status === 'standard' || personalOffer.status === 'non-standard') &&
    Boolean(personalOffer.priceDisplay);

  let couplesPurchasable = false;
  let couplesPriceDisplay: string | null = null;

  if (billing.phase === 'loaded') {
    const couplesTier = tiers.find((tier) => tier.id === 'couples');
    const validCouplesTier =
      Boolean(couplesTier) &&
      Number.isFinite(couplesTier?.priceCents) &&
      (couplesTier?.priceCents ?? 0) > 0 &&
      couplesTier?.priceDisplay === formatPriceCents(couplesTier?.priceCents ?? 0);

    if (couplesTier && validCouplesTier) {
      const waffoCouplesActive = billing.ready && billing.products.includes('couples');
      const hostedCouplesActive =
        checkoutConfig.isLiveConfigured && Boolean(checkoutConfig.urls.couples);

      if (waffoCouplesActive) {
        const isStandardCouplesTier =
          couplesTier.priceCents === STANDARD_COUPLES_CENTS &&
          couplesTier.priceDisplay === '$29';
        const hostedVariantConflict =
          hostedCouplesActive && checkoutConfig.priceVariant !== 'standard';
        if (isStandardCouplesTier && !hostedVariantConflict) {
          couplesPurchasable = true;
          couplesPriceDisplay = couplesTier.priceDisplay;
        }
      } else if (hostedCouplesActive && checkoutConfig.priceVariant === variant) {
        couplesPurchasable = true;
        couplesPriceDisplay = couplesTier.priceDisplay;
      }
    }
  }

  return {
    personal: {
      purchasable: personalPurchasable,
      priceDisplay: personalPurchasable ? personalOffer.priceDisplay : null,
    },
    couples: {
      purchasable: couplesPurchasable,
      priceDisplay: couplesPriceDisplay,
    },
  };
}
