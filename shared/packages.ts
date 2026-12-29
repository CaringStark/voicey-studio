export type PaymentGatewayId = 'squad' | 'bachs' | 'nexapay';
export type SupportedCurrency = 'NGN' | 'USD';
export type PaymentFlow = 'redirect' | 'virtual_account';

export interface CreditPackage {
  id: string;
  name: string;
  tagline: string;
  characters: number;
  priceNgnMinor: number; // Kobo (100 kobo = 1 NGN)
  priceUsdMinor: number; // Cents (100 cents = 1 USD)
  estimatedMinutes: number;
  popular?: boolean;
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

export const DEFAULT_VERIFIED_SIGNUP_BONUS = 2500;
export const MAX_CLOUD_TTS_CHARS = 2500;
export const MAX_REFERENCE_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB

export const CREDIT_PACKAGES: readonly CreditPackage[] = [
  {
    id: 'starter_25k',
    name: 'Starter Pack',
    tagline: 'Great for short reels, intros & voice tests',
    characters: 25_000,
    priceNgnMinor: 250_000, // ₦2,500
    priceUsdMinor: 200,     // $2.00
    estimatedMinutes: 30,
  },
  {
    id: 'creator_100k',
    name: 'Creator Studio Pack',
    tagline: 'Ideal for YouTubers, skits & audiobooks',
    characters: 100_000,
    priceNgnMinor: 750_000, // ₦7,500
    priceUsdMinor: 550,     // $5.50
    estimatedMinutes: 120,
    popular: true,
  },
  {
    id: 'studio_350k',
    name: 'Agency Pack',
    tagline: 'High-volume production teams & podcasts',
    characters: 350_000,
    priceNgnMinor: 2_500_000, // ₦25,000
    priceUsdMinor: 1_999,     // $19.99
    estimatedMinutes: 420,
  },
] as const;

export function findCreditPackage(packageId: string): CreditPackage | undefined {
  return CREDIT_PACKAGES.find((pkg) => pkg.id === packageId);
}

export function formatPackPrice(pkg: CreditPackage, currency: SupportedCurrency): string {
  if (currency === 'NGN') {
    return `₦${(pkg.priceNgnMinor / 100).toLocaleString('en-NG')}`;
  }
  return `$${(pkg.priceUsdMinor / 100).toFixed(2)}`;
}
