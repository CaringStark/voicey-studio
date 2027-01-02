export type PaymentGatewayId = 'squad' | 'bachs' | 'nexapay';
export type SupportedCurrency = 'NGN' | 'USD';
export type PaymentFlow = 'redirect' | 'virtual_account';
export type BillingItemKind = 'plan' | 'topup';
export type PlanTierId = 'creator' | 'pro_studio';
export type PlanInterval = 'monthly' | 'quarterly';

export interface CreditPackage {
  id: string;
  name: string;
  tagline: string;
  kind: BillingItemKind;
  characters: number;
  priceNgnMinor: number; // Kobo (100 kobo = 1 NGN)
  priceUsdMinor: number; // Cents (100 cents = 1 USD)
  estimatedMinutes: number;
  popular?: boolean;
  planTier?: PlanTierId;
  interval?: PlanInterval;
  durationDays?: number;
  monthlyAllowance?: number;
  dropsCount?: number;
  rolloverCap?: number;
  savingsBadge?: string;
  neverExpires?: boolean;
}

export interface PaymentGatewayMeta {
  id: PaymentGatewayId;
  name: string;
  tagline: string;
  flow: PaymentFlow;
  currencies: readonly SupportedCurrency[];
}

export const PAYMENT_GATEWAY_CATALOG: readonly PaymentGatewayMeta[] = [
  {
    id: 'squad',
    name: 'Squad (GTCO)',
    tagline: 'Nigerian Cards, Bank Transfer & USSD (NGN)',
    flow: 'redirect',
    currencies: ['NGN'],
  },
  {
    id: 'bachs',
    name: 'Bachs.io',
    tagline: 'Global USD Cards, Bank Transfer & Stablecoins',
    flow: 'redirect',
    currencies: ['USD', 'NGN'],
  },
  {
    id: 'nexapay',
    name: 'NexaPay Bank Transfer',
    tagline: 'Instant temporary NGN account inside checkout',
    flow: 'virtual_account',
    currencies: ['NGN'],
  },
] as const;

export const DEFAULT_VERIFIED_SIGNUP_BONUS = 1000;
export const MAX_CLOUD_TTS_CHARS = 2500;
export const MAX_REFERENCE_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB

export const SUBSCRIPTION_PLANS: readonly CreditPackage[] = [
  {
    id: 'creator_monthly',
    name: 'Creator Plan (1 Month)',
    tagline: '100K credits for 30 days · unused credits roll over up to 2× on renewal',
    kind: 'plan',
    planTier: 'creator',
    interval: 'monthly',
    durationDays: 30,
    monthlyAllowance: 100_000,
    dropsCount: 1,
    rolloverCap: 200_000,
    characters: 100_000,
    priceNgnMinor: 750_000, // ₦7,500
    priceUsdMinor: 600,     // $6.00
    estimatedMinutes: 120,
    popular: true,
  },
  {
    id: 'creator_quarterly',
    name: 'Creator Plan (3 Months)',
    tagline: '100K credits dropped every 30 days · 300K total over 90 days',
    kind: 'plan',
    planTier: 'creator',
    interval: 'quarterly',
    durationDays: 90,
    monthlyAllowance: 100_000,
    dropsCount: 3,
    rolloverCap: 200_000,
    savingsBadge: 'Save 15%',
    characters: 300_000,
    priceNgnMinor: 1_900_000, // ₦19,000
    priceUsdMinor: 1_500,     // $15.00
    estimatedMinutes: 360,
  },
  {
    id: 'pro_monthly',
    name: 'Pro Studio Plan (1 Month)',
    tagline: '350K credits for 30 days · built for agencies, podcasts & high output',
    kind: 'plan',
    planTier: 'pro_studio',
    interval: 'monthly',
    durationDays: 30,
    monthlyAllowance: 350_000,
    dropsCount: 1,
    rolloverCap: 700_000,
    characters: 350_000,
    priceNgnMinor: 2_200_000, // ₦22,000
    priceUsdMinor: 1_800,     // $18.00
    estimatedMinutes: 420,
  },
  {
    id: 'pro_quarterly',
    name: 'Pro Studio Plan (3 Months)',
    tagline: '350K credits dropped every 30 days · 1.05M total over 90 days',
    kind: 'plan',
    planTier: 'pro_studio',
    interval: 'quarterly',
    durationDays: 90,
    monthlyAllowance: 350_000,
    dropsCount: 3,
    rolloverCap: 700_000,
    savingsBadge: 'Save 15%',
    characters: 1_050_000,
    priceNgnMinor: 5_600_000, // ₦56,000
    priceUsdMinor: 4_600,     // $46.00
    estimatedMinutes: 1260,
  },
] as const;

export const TOPUP_PACKAGES: readonly CreditPackage[] = [
  {
    id: 'topup_starter',
    name: 'Starter Top-Up',
    tagline: 'One-time boost · credits never expire',
    kind: 'topup',
    neverExpires: true,
    characters: 35_000,
    priceNgnMinor: 350_000, // ₦3,500
    priceUsdMinor: 300,     // $3.00
    estimatedMinutes: 42,
  },
  {
    id: 'topup_boost',
    name: 'Boost Top-Up',
    tagline: 'Extra credits anytime · stacks on any plan',
    kind: 'topup',
    neverExpires: true,
    characters: 100_000,
    priceNgnMinor: 1_000_000, // ₦10,000
    priceUsdMinor: 800,       // $8.00
    estimatedMinutes: 120,
    popular: true,
  },
] as const;

export const CREDIT_PACKAGES: readonly CreditPackage[] = [
  ...SUBSCRIPTION_PLANS,
  ...TOPUP_PACKAGES,
] as const;

const LEGACY_PACKAGE_NAMES: Record<string, string> = {
  starter_25k: 'Starter Pack (Legacy)',
  creator_100k: 'Creator Studio Pack (Legacy)',
  studio_350k: 'Agency Pack (Legacy)',
};

export function findCreditPackage(packageId: string): CreditPackage | undefined {
  return CREDIT_PACKAGES.find((pkg) => pkg.id === packageId);
}

/** Resolves display labels for both active plan/top-up SKUs and historical legacy packs. */
export function getPackageDisplayName(packageId: string): string {
  return findCreditPackage(packageId)?.name || LEGACY_PACKAGE_NAMES[packageId] || packageId;
}

export function formatPackPrice(pkg: CreditPackage, currency: SupportedCurrency): string {
  if (currency === 'NGN') {
    return `₦${(pkg.priceNgnMinor / 100).toLocaleString('en-NG')}`;
  }
  return `$${(pkg.priceUsdMinor / 100).toFixed(2)}`;
}
