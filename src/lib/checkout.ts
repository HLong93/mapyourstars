/**
 * MapYourStars Checkout Adapter
 *
 * Supports Waffo, PayPal, and Creem hosted payment links configured via Vite environment variables.
 * When no live payment URL is configured, returns a structured demo mode response so the UI
 * can transparently explain the configuration state and offer an in-browser preview unlock.
 */

export type CheckoutProvider = 'waffo' | 'paypal' | 'creem' | 'demo';

export type DossierTierId = 'personal' | 'couples';

export type PriceVariant = 'standard' | 'intro';

export interface PricingTier {
  id: DossierTierId;
  name: string;
  priceCents: number;
  priceDisplay: string;
  variantNote?: string;
  cadence: string;
  description: string;
  features: string[];
}

export interface CheckoutConfig {
  provider: CheckoutProvider;
  providerLabel: string;
  priceVariant: PriceVariant;
  isLiveConfigured: boolean;
  urls: Record<DossierTierId, string | null>;
}

export interface CheckoutStartContext {
  birthDate: string;
  birthCity: string;
  partnerCity?: string;
}

export interface CheckoutResult {
  mode: 'redirect' | 'demo';
  provider: CheckoutProvider;
  providerLabel: string;
  tierId: DossierTierId;
  url?: string;
  message: string;
}

const PROVIDER_LABELS: Record<CheckoutProvider, string> = {
  waffo: 'Waffo',
  paypal: 'PayPal',
  creem: 'Creem',
  demo: 'Preview mode',
};

function readEnv(key: string): string {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  return (env?.[key] ?? '').trim();
}

/**
 * Resolves the active price variant (`standard` = $14.90 default, `intro` = $9.90 A/B test).
 * Supports both build-time env `VITE_PRICE_VARIANT=intro` and optional `?price=990` query testing.
 */
export function resolvePriceVariant(): PriceVariant {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('price');
    if (q === '990' || q === '9.90' || q === 'intro') return 'intro';
    if (q === '1490' || q === '14.90' || q === 'standard') return 'standard';
  }
  const envVariant = readEnv('VITE_PRICE_VARIANT').toLowerCase();
  if (envVariant === 'intro' || envVariant === '990' || envVariant === '9.90') {
    return 'intro';
  }
  return 'standard';
}

function getProviderUrls(provider: Exclude<CheckoutProvider, 'demo'>): Record<DossierTierId, string | null> {
  if (provider === 'waffo') {
    return {
      personal: readEnv('VITE_WAFFO_CHECKOUT_URL_PERSONAL') || null,
      couples: readEnv('VITE_WAFFO_CHECKOUT_URL_COUPLES') || null,
    };
  }
  if (provider === 'paypal') {
    return {
      personal: readEnv('VITE_PAYPAL_CHECKOUT_URL_PERSONAL') || null,
      couples: readEnv('VITE_PAYPAL_CHECKOUT_URL_COUPLES') || null,
    };
  }
  return {
    personal: readEnv('VITE_CREEM_CHECKOUT_URL_PERSONAL') || null,
    couples: readEnv('VITE_CREEM_CHECKOUT_URL_COUPLES') || null,
  };
}

export function getCheckoutConfig(): CheckoutConfig {
  const requested = readEnv('VITE_CHECKOUT_PROVIDER').toLowerCase();
  const candidates: Exclude<CheckoutProvider, 'demo'>[] =
    requested === 'waffo' || requested === 'paypal' || requested === 'creem'
      ? [requested]
      : ['waffo', 'paypal', 'creem'];

  for (const provider of candidates) {
    const urls = getProviderUrls(provider);
    if (urls.personal || urls.couples) {
      return {
        provider,
        providerLabel: PROVIDER_LABELS[provider],
        priceVariant: resolvePriceVariant(),
        isLiveConfigured: true,
        urls,
      };
    }
  }

  return {
    provider: 'demo',
    providerLabel: PROVIDER_LABELS.demo,
    priceVariant: resolvePriceVariant(),
    isLiveConfigured: false,
    urls: {
      personal: null,
      couples: null,
    },
  };
}

export function getPricingTiers(variant: PriceVariant = resolvePriceVariant()): PricingTier[] {
  const personalPriceCents = variant === 'intro' ? 990 : 1490;
  const personalPriceDisplay = variant === 'intro' ? '$9.90' : '$14.90';

  return [
    {
      id: 'personal',
      name: 'Personal 20-City Dossier',
      priceCents: personalPriceCents,
      priceDisplay: personalPriceDisplay,
      variantNote: variant === 'intro' ? 'Introductory test pricing' : undefined,
      cadence: 'one-time payment',
      description:
        'Unlocks your complete ranked 20-city atlas ledger with exact planetary line distances and birth-time stability checks.',
      features: [
        'Full #1 to #20 ranked global cities across 500 destinations',
        '5-dimension breakdown (Career, Love, Wealth, Peace, Nomad) per city',
        'Exact active planetary lines, km orbs, and full editorial interpretations',
        'Complete birth-time sensitivity stability table across all 20 cities',
        'Print-ready report view and unlimited 9:16 observatory poster exports',
      ],
    },
    {
      id: 'couples',
      name: 'Couples Relocation Dossier',
      priceCents: 2490,
      priceDisplay: '$24.90',
      cadence: 'one-time payment',
      description:
        'Everything in the Personal Dossier plus full 20-city joint relocation compatibility for two birth charts.',
      features: [
        'Top 20 shared cities ranked by balanced dual-chart intersection',
        'Partner A vs. Partner B individual scores and harmony balance index',
        'Echo planet markers where both charts share the same planetary motif',
        'Includes both individual 20-city rankings and 1-on-1 city comparison',
        'Joint Couples 9:16 observatory poster export',
      ],
    },
  ];
}

/**
 * Initiates checkout for a selected dossier tier.
 * Uses the configured Waffo, PayPal, or Creem hosted checkout URL if present;
 * otherwise returns a clean demo result without throwing or faking payment.
 */
export function startCheckout(
  tierId: DossierTierId,
  context: CheckoutStartContext,
): CheckoutResult {
  const config = getCheckoutConfig();
  const baseUrl = config.urls[tierId];

  if (config.isLiveConfigured && baseUrl) {
    try {
      const target = new URL(baseUrl);
      target.searchParams.set('tier', tierId);
      target.searchParams.set('variant', config.priceVariant);
      if (context.birthDate) target.searchParams.set('chart_date', context.birthDate);
      if (context.birthCity) target.searchParams.set('chart_origin', context.birthCity);

      if (typeof window !== 'undefined') {
        window.open(target.toString(), '_blank', 'noopener,noreferrer');
      }

      return {
        mode: 'redirect',
        provider: config.provider,
        providerLabel: config.providerLabel,
        tierId,
        url: target.toString(),
        message: `Opened secure ${config.providerLabel} checkout in a new tab.`,
      };
    } catch {
      return {
        mode: 'demo',
        provider: 'demo',
        providerLabel: PROVIDER_LABELS.demo,
        tierId,
        message:
          'Configured checkout URL could not be parsed. Inspect the sample report or activate the in-browser preview below.',
      };
    }
  }

  return {
    mode: 'demo',
    provider: 'demo',
    providerLabel: PROVIDER_LABELS.demo,
    tierId,
    message:
      'Live Waffo, PayPal, or Creem checkout links are not configured in this build environment. You can review the complete Sample Report or activate an in-browser preview of ranks #4 to #20 right now.',
  };
}
