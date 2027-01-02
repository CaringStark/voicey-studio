import type { CreditLedgerEntry, PaymentGatewayId, PaymentStatus, SupportedCurrency } from '../../../../../shared';

export function formatAdminMoney(amountMinor: number, currency: SupportedCurrency): string {
  if (currency === 'NGN') {
    return `₦${(amountMinor / 100).toLocaleString('en-NG')}`;
  }
  return `$${(amountMinor / 100).toFixed(2)}`;
}

export function formatAdminDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatGatewayName(gateway: PaymentGatewayId): string {
  if (gateway === 'squad') return 'Squad (GTCO)';
  if (gateway === 'bachs') return 'Bachs.io';
  return 'NexaPay';
}

export function getPaymentBadgeClass(status: PaymentStatus): string {
  switch (status) {
    case 'succeeded':
      return 'bg-(--color-success-soft) text-(--color-success)';
    case 'failed':
      return 'bg-(--color-danger-soft) text-(--color-danger)';
    case 'expired':
      return 'bg-(--color-surface-muted) text-(--color-text-tertiary)';
    case 'pending':
    default:
      return 'bg-(--color-warning-soft) text-(--color-warning)';
  }
}

export function formatLedgerReasonLabel(reason: CreditLedgerEntry['reason']): string {
  switch (reason) {
    case 'verified_bonus':
      return 'Verified Bonus';
    case 'purchase':
      return 'Top-Up Purchase';
    case 'plan_grant':
      return 'Plan Credit Grant';
    case 'plan_expire':
      return 'Plan Expired';
    case 'promo_redeem':
      return 'Promo Redeem';
    case 'tts_reserve':
      return 'Speech Synthesis';
    case 'tts_refund':
      return 'Failed Job Refund';
    case 'admin_adjust':
      return 'Admin Adjust';
  }
}
