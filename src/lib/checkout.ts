/**
 * MapYourStars V5 Checkout & Anti-Subscription Pricing Architecture
 *
 * Pure one-time commissions ($19 Personal / $29 Couples / $49 Circle 5-Pack)
 * plus optional unchecked Relocated Solar Return Birthday Chapter (+$7).
 * Supports Waffo, PayPal, and Creem hosted checkout links via Vite env vars,
 * localStorage unlock persistence, and a serene client-side Archival Preview mode
 * whenever hosted payment links are not active in the current build.
 */

export type CheckoutProvider = 'waffo' | 'paypal' | 'creem' | 'preview';

export type DossierTierId = 'personal' | 'couples' | 'circle';

export type PriceVariant = 'standard' | 'mid' | 'intro';

export const UNLOCK_STORAGE_KEY = 'mapyourstars_v5_unlock';

export interface BirthdayAddonConfig {
  id: 'birthday-solar-return';
  name: string;
  priceCents: number;
  priceDisplay: string;
  description: string;
}

export const BIRTHDAY_ADDON: BirthdayAddonConfig = {
  id: 'birthday-solar-return',
  name: 'Next-Year Birthday Solar Return Deep Chapter',
  priceCents: 700,
  priceDisplay: '+$7',
  description:
    'Exact Solar Return UTC calculation & top 5 birthday cities to reset your next 12 months.',
};

export interface PricingTier {
  id: DossierTierId;
  name: string;
  shortName: string;
  priceCents: number;
  priceDisplay: string;
  badge?: string;
  variantNote?: string;
  upgradeNote?: string;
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
  birthdayAddon?: boolean;
}

export interface CheckoutResult {
  mode: 'redirect' | 'preview';
  provider: CheckoutProvider;
  providerLabel: string;
  tierId: DossierTierId;
  birthdayAddon: boolean;
  url?: string;
  message: string;
}

export interface SavedUnlockState {
  unlocked: boolean;
  tier: DossierTierId;
  birthdayAddon: boolean;
  unlockedAtIso: string;
  source: 'preview' | 'checkout' | 'gift';
}

const PROVIDER_LABELS: Record<CheckoutProvider, string> = {
  waffo: 'Waffo',
  paypal: 'PayPal',
  creem: 'Creem',
  preview: 'Archival Preview',
};

const VALID_TIERS = new Set<DossierTierId>(['personal', 'couples', 'circle']);

function readEnv(key: string): string {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  return (env?.[key] ?? '').trim();
}

/**
 * Formats USD cents cleanly: whole dollars render as `$19`, fractional as `$14.90`.
 */
export function formatPriceCents(cents: number): string {
  const safe = Math.max(0, Math.round(cents));
  if (safe % 100 === 0) {
    return `$${safe / 100}`;
  }
  return `$${(safe / 100).toFixed(2)}`;
}

/**
 * Resolves the active Personal Monograph price variant:
 * - `standard` ($19 default)
 * - `mid` (?price=1490 -> $14.90)
 * - `intro` (?price=990 -> $9.90)
 * Supports URL query param `?price=` and build-time `VITE_PRICE_VARIANT`.
 */
export function resolvePriceVariant(): PriceVariant {
  // Production checkout offers the fixed catalog price. Preview links must not advertise a different total.
  if (import.meta.env.PROD) return 'standard';
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const q = (params.get('price') ?? '').trim().toLowerCase();
      if (q === '990' || q === '9.90' || q === 'intro') return 'intro';
      if (q === '1490' || q === '14.90' || q === 'mid') return 'mid';
      if (q === '1900' || q === '19' || q === '19.00' || q === 'standard') return 'standard';
    } catch {
      // ignore URL parsing errors
    }
  }
  const envVariant = readEnv('VITE_PRICE_VARIANT').toLowerCase();
  if (envVariant === 'intro' || envVariant === '990' || envVariant === '9.90') {
    return 'intro';
  }
  if (envVariant === 'mid' || envVariant === '1490' || envVariant === '14.90') {
    return 'mid';
  }
  return 'standard';
}

function getProviderUrls(
  provider: Exclude<CheckoutProvider, 'preview'>,
): Record<DossierTierId, string | null> {
  if (provider === 'waffo') {
    return {
      personal: readEnv('VITE_WAFFO_CHECKOUT_URL_PERSONAL') || null,
      couples: readEnv('VITE_WAFFO_CHECKOUT_URL_COUPLES') || null,
      circle: readEnv('VITE_WAFFO_CHECKOUT_URL_CIRCLE') || null,
    };
  }
  if (provider === 'paypal') {
    return {
      personal: readEnv('VITE_PAYPAL_CHECKOUT_URL_PERSONAL') || null,
      couples: readEnv('VITE_PAYPAL_CHECKOUT_URL_COUPLES') || null,
      circle: readEnv('VITE_PAYPAL_CHECKOUT_URL_CIRCLE') || null,
    };
  }
  return {
    personal: readEnv('VITE_CREEM_CHECKOUT_URL_PERSONAL') || null,
    couples: readEnv('VITE_CREEM_CHECKOUT_URL_COUPLES') || null,
    circle: readEnv('VITE_CREEM_CHECKOUT_URL_CIRCLE') || null,
  };
}

export function getCheckoutConfig(): CheckoutConfig {
  const requested = readEnv('VITE_CHECKOUT_PROVIDER').toLowerCase();
  const candidates: Exclude<CheckoutProvider, 'preview'>[] =
    requested === 'waffo' || requested === 'paypal' || requested === 'creem'
      ? [requested]
      : ['waffo', 'paypal', 'creem'];

  for (const provider of candidates) {
    const urls = getProviderUrls(provider);
    if (urls.personal || urls.couples || urls.circle) {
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
    provider: 'preview',
    providerLabel: PROVIDER_LABELS.preview,
    priceVariant: resolvePriceVariant(),
    isLiveConfigured: false,
    urls: {
      personal: null,
      couples: null,
      circle: null,
    },
  };
}

/**
 * Returns the approved 3-tier anti-subscription one-time pricing ladder:
 * - Personal Celestial Monograph ($19 default, or $14.90 / $9.90 via ?price=)
 * - Couples & Co-Founders Edition ($29, Most Popular)
 * - Circle & Gift Pack — 5 Monographs ($49)
 */
export function getPricingTiers(variant: PriceVariant = resolvePriceVariant()): PricingTier[] {
  const personalPriceCents = variant === 'intro' ? 990 : variant === 'mid' ? 1490 : 1900;
  const personalPriceDisplay = formatPriceCents(personalPriceCents);
  const personalVariantNote =
    variant === 'intro'
      ? 'Introductory collector edition pricing'
      : variant === 'mid'
        ? 'Early studio edition pricing'
        : undefined;

  return [
    {
      id: 'personal',
      name: 'Personal Celestial Monograph',
      shortName: 'Personal',
      priceCents: personalPriceCents,
      priceDisplay: personalPriceDisplay,
      variantNote: personalVariantNote,
      upgradeNote: 'Already purchased? Email hello@mapyourstars.com with your receipt before upgrading',
      cadence: 'one-time · never renews',
      description:
        'Your permanent 30-page personalized interactive + printable PDF book engraved to exact VSOP87 coordinates.',
      features: [
        'Complete 30-page personalized interactive + printable PDF book',
        'All 20 ranked sanctuaries across 291 curated destinations',
        'Top 10 Crucible Avoidance Map (Saturn · Pluto · Mars)',
        'Real personal 2026–2027 month-by-month transit calendar',
        'Full ±15m birth-time stability audit table & 4 collectible 9:16 posters',
      ],
    },
    {
      id: 'couples',
      name: 'Couples & Co-Founders Edition',
      shortName: 'Couples',
      priceCents: 2900,
      priceDisplay: '$29',
      badge: 'Most Popular',
      upgradeNote: 'Already purchased? Email hello@mapyourstars.com with your receipt before upgrading',
      cadence: 'one-time · never renews',
      description:
        'Both complete 30-page personal monographs plus full 20 shared horizon cities and mutual crucible avoidance.',
      features: [
        'Both complete 30-page personal monographs (Partner A & Partner B)',
        'Full 20 shared horizon cities ranked for balanced harmony',
        'Mutual crucible avoidance map & Echo Planet alignment highlights',
        'Private partner self-fill invite link (#trip= / #sync=)',
        'Includes Couples 9:16 collectible poster edition',
      ],
    },
    {
      id: 'circle',
      name: 'Circle & Gift Pack (5 Monographs)',
      shortName: 'Circle 5-Pack',
      priceCents: 4900,
      priceDisplay: '$49',
      cadence: 'one-time · never renews',
      description:
        'Five full personalized monograph editions for family, best friends, gifting, or studio consultations.',
      features: [
        '5 complete 30-page personalized monograph editions',
        'Private gift dedication links (#gift=) with zero server storage',
        'Full 6-person Group Trip harmony planner across 291 curated destinations',
        'All personal, couples, and group crucible avoidance ledgers',
        'Instant printable PDFs & collectible 9:16 prints for every chart',
      ],
    },
  ];
}

/**
 * Loads persisted V5 unlock status from browser-local storage (`mapyourstars_v5_unlock`).
 */
export function loadSavedUnlock(): SavedUnlockState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(UNLOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedUnlockState> | null;
    if (!parsed || parsed.unlocked !== true) return null;
    const tier: DossierTierId =
      parsed.tier && VALID_TIERS.has(parsed.tier) ? parsed.tier : 'personal';
    const source: SavedUnlockState['source'] =
      parsed.source === 'checkout' || parsed.source === 'gift' || parsed.source === 'preview'
        ? parsed.source
        : 'preview';
    return {
      unlocked: true,
      tier,
      birthdayAddon: Boolean(parsed.birthdayAddon),
      unlockedAtIso:
        typeof parsed.unlockedAtIso === 'string' && parsed.unlockedAtIso
          ? parsed.unlockedAtIso
          : new Date().toISOString(),
      source,
    };
  } catch {
    return null;
  }
}

/**
 * Persists V5 unlock status cleanly into browser-local storage (`mapyourstars_v5_unlock`).
 */
export function saveUnlockState(state: SavedUnlockState): SavedUnlockState {
  const normalized: SavedUnlockState = {
    unlocked: Boolean(state.unlocked),
    tier: VALID_TIERS.has(state.tier) ? state.tier : 'personal',
    birthdayAddon: Boolean(state.birthdayAddon),
    unlockedAtIso: state.unlockedAtIso || new Date().toISOString(),
    source:
      state.source === 'checkout' || state.source === 'gift' || state.source === 'preview'
        ? state.source
        : 'preview',
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(UNLOCK_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore quota/private-mode storage failures gracefully
    }
  }
  return normalized;
}

/**
 * Clears any saved unlock state from browser-local storage.
 */
export function clearSavedUnlock(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(UNLOCK_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Initiates one-time commission checkout for a selected monograph tier.
 * When Waffo, PayPal, or Creem hosted checkout URLs are present, opens secure hosted checkout
 * with tier, variant, optional birthday_addon=1, chart_date, and chart_origin query parameters.
 * Otherwise returns a serene Archival Preview mode response with confident consumer copy.
 */
export function startCheckout(
  tierId: DossierTierId,
  context: CheckoutStartContext,
): CheckoutResult {
  const config = getCheckoutConfig();
  const baseUrl = config.urls[tierId];
  const birthdayAddon = Boolean(context.birthdayAddon);

  if (config.isLiveConfigured && baseUrl) {
    try {
      const target = new URL(baseUrl);
      target.searchParams.set('tier', tierId);
      target.searchParams.set('variant', config.priceVariant);
      if (birthdayAddon) target.searchParams.set('birthday_addon', '1');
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
        birthdayAddon,
        url: target.toString(),
        message: `Your secure ${config.providerLabel} commission window has opened in a new tab. Your monograph remains computed privately in this browser.`,
      };
    } catch {
      // Fall through cleanly to serene Archival Preview mode
    }
  }

  return {
    mode: 'preview',
    provider: 'preview',
    providerLabel: PROVIDER_LABELS.preview,
    tierId,
    birthdayAddon,
    message:
      'Instant Archival Preview is open for your birth sky. Read Chapter 1 free or activate the full 30-page interactive edition directly in your browser.',
  };
}
