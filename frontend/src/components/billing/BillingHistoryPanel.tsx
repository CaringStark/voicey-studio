import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Plus,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import type { CreditLedgerEntry, PaymentRecord } from '../../../../shared';
import { useAuthStore } from '../../stores/useAuthStore';
import { useBillingStore } from '../../stores/useBillingStore';
import { useToastStore } from '../../stores/useToastStore';

type StatusFilter = 'all' | 'succeeded' | 'pending' | 'failed';

function formatMoney(amountMinor: number, currency: PaymentRecord['currency']): string {
  if (currency === 'NGN') {
    return `₦${(amountMinor / 100).toLocaleString('en-NG')}`;
  }
  return `$${(amountMinor / 100).toFixed(2)}`;
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatGatewayLabel(gateway: PaymentRecord['gateway']): string {
  if (gateway === 'squad') return 'Squad (GTCO)';
  if (gateway === 'bachs') return 'Bachs.io';
  return 'NexaPay';
}

function formatLedgerReason(entry: CreditLedgerEntry): string {
  if (entry.reason === 'admin_adjust' && entry.reference_id?.startsWith('promo_')) {
    return 'Promo Code Bonus';
  }
  switch (entry.reason) {
    case 'verified_bonus':
      return 'Verified Starter Bonus';
    case 'purchase':
      return 'Top-Up Purchase';
    case 'plan_grant':
      return 'Plan Credit Grant';
    case 'plan_expire':
      return 'Plan Credits Expired';
    case 'promo_redeem':
      return 'Promo Code Bonus';
    case 'tts_reserve':
      return 'Speech Synthesis';
    case 'tts_refund':
      return 'Automatic Job Refund';
    case 'admin_adjust':
      return 'Account Adjustment';
  }
}

export const BillingHistoryPanel: React.FC = () => {
  const { user } = useAuthStore();
  const { showToast } = useToastStore();
  const {
    payments,
    ledger,
    isLoadingHistory,
    isVerifyingPayment,
    loadBillingHistory,
    openTopUp,
    syncPayment,
  } = useBillingStore();

  const [view, setView] = useState<'payments' | 'ledger'>('payments');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  useEffect(() => {
    void loadBillingHistory();
  }, [loadBillingHistory]);

  const handleVerifyRow = async (payment: PaymentRecord) => {
    setVerifyingId(payment.id);
    try {
      const res = await syncPayment(payment.id, true);
      if (res.payment.status === 'pending') {
        showToast({
          type: 'info',
          title: 'Payment Still Pending',
          message: 'Complete checkout or click Resume to finish payment.',
        });
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Verification Failed',
        message: err instanceof Error ? err.message : 'Unable to check payment status right now.',
      });
    } finally {
      setVerifyingId(null);
    }
  };

  const handleResumePending = (payment: PaymentRecord) => {
    useBillingStore.setState({
      activePayment: payment,
      modalNotice: null,
      isTopUpOpen: true,
    });
  };

  const filteredPayments = payments.filter((payment) => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'failed') {
      return payment.status === 'failed' || payment.status === 'expired';
    }
    return payment.status === statusFilter;
  });

  return (
    <section className="voicey-glass-card rounded-[20px] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-(--color-border)/50">
        <div>
          <h4 className="text-sm font-semibold text-(--color-text)">
            Transactions &amp; Credit History
          </h4>
          <p className="text-xs text-(--color-text-secondary) mt-0.5">
            Track every top-up transaction, verify pending checkouts, and inspect credit ledger activity.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isLoadingHistory}
            onClick={() => void loadBillingHistory()}
            aria-label="Refresh transactions"
            className="voicey-glass-pill w-8 h-8 rounded-full flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer disabled:opacity-45"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingHistory ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => openTopUp()}
            className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Plans &amp; Top-Up</span>
          </button>
        </div>
      </div>

      {/* View Switcher + Balance */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="voicey-glass-pill rounded-full p-1 inline-flex items-center gap-1">
          {(
            [
              { id: 'payments', label: `Transactions (${payments.length})` },
              { id: 'ledger', label: `Credit Ledger (${ledger.length})` },
            ] as const
          ).map((tab) => {
            const active = view === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setView(tab.id)}
                className={[
                  'rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer',
                  active
                    ? 'voicey-segment-active text-(--color-text)'
                    : 'text-(--color-text-secondary) hover:text-(--color-text)',
                ].join(' ')}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <span className="text-xs font-mono-tabular text-(--color-text-secondary)">
          Available:{' '}
          <strong className="text-(--color-system-blue)">
            {(user?.character_balance ?? 0).toLocaleString()} credits
          </strong>
          {(user?.plan_credits ?? 0) > 0 && (
            <span className="ml-1.5 text-[11px] text-(--color-text-tertiary)">
              (Plan: {(user?.plan_credits ?? 0).toLocaleString()} · Top-Up:{' '}
              {(user?.topup_credits ?? 0).toLocaleString()})
            </span>
          )}
        </span>
      </div>

      {/* Status Filter Strip on Transactions */}
      {view === 'payments' && payments.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter transactions by status">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'succeeded', label: 'Paid' },
              { id: 'pending', label: 'Pending' },
              { id: 'failed', label: 'Failed' },
            ] as const
          ).map((chip) => {
            const active = statusFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setStatusFilter(chip.id)}
                className={[
                  'rounded-full px-3 py-1 text-[11px] font-medium transition-all cursor-pointer',
                  active
                    ? 'voicey-segment-active text-(--color-text)'
                    : 'voicey-glass-pill text-(--color-text-secondary) hover:text-(--color-text)',
                ].join(' ')}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Lists */}
      {isLoadingHistory && payments.length === 0 && ledger.length === 0 ? (
        <div className="voicey-glass-inner rounded-[14px] p-5 flex items-center justify-center gap-2 text-xs text-(--color-text-secondary)">
          <Loader2 className="w-4 h-4 animate-spin text-(--color-system-blue)" />
          <span>Loading transactions…</span>
        </div>
      ) : view === 'payments' ? (
        filteredPayments.length === 0 ? (
          <div className="voicey-glass-inner rounded-[14px] p-5 text-center space-y-2.5">
            <CreditCard className="w-5 h-5 text-(--color-text-tertiary) mx-auto" />
            <p className="text-xs text-(--color-text-secondary)">
              {payments.length === 0
                ? 'No credit pack transactions yet. Top up anytime—credits never expire.'
                : `No ${statusFilter} transactions found.`}
            </p>
            {payments.length === 0 && (
              <button
                type="button"
                onClick={() => openTopUp()}
                className="voicey-glass-pill rounded-full px-3.5 py-1.5 text-xs font-medium text-(--color-system-blue) hover:opacity-90 cursor-pointer"
              >
                Browse Credit Packs
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {filteredPayments.map((payment) => {
              const isChecking = isVerifyingPayment && verifyingId === payment.id;
              return (
                <div
                  key={payment.id}
                  className="voicey-glass-inner rounded-[14px] px-3.5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-(--color-text)">
                        {payment.package_name}
                      </span>
                      <span className="font-mono-tabular text-(--color-system-blue)">
                        +{payment.characters_granted.toLocaleString()} credits
                      </span>
                    </div>
                    <div className="text-[11px] text-(--color-text-secondary) font-mono-tabular">
                      {formatGatewayLabel(payment.gateway)} · {formatShortDate(payment.created_at)} · Ref {payment.gateway_reference}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-tabular font-semibold text-(--color-text)">
                      {formatMoney(payment.amount_minor, payment.currency)}
                    </span>

                    {payment.status === 'succeeded' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-(--color-success-soft) text-(--color-success)">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Paid</span>
                      </span>
                    ) : payment.status === 'pending' ? (
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-(--color-warning-soft) text-(--color-warning)">
                          <Clock className="w-3 h-3" />
                          <span>Pending</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleResumePending(payment)}
                          className="voicey-glass-pill rounded-full px-2.5 py-1 text-[11px] font-medium text-(--color-text) cursor-pointer"
                        >
                          Resume
                        </button>
                        <button
                          type="button"
                          disabled={isChecking}
                          onClick={() => void handleVerifyRow(payment)}
                          className="voicey-glass-pill rounded-full px-2.5 py-1 text-[11px] font-medium text-(--color-system-blue) inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          {isChecking && <Loader2 className="w-3 h-3 animate-spin" />}
                          <span>{isChecking ? 'Checking…' : 'Verify'}</span>
                        </button>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-(--color-danger-soft) text-(--color-danger) capitalize">
                        <XCircle className="w-3 h-3" />
                        <span>{payment.status}</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : ledger.length === 0 ? (
        <div className="voicey-glass-inner rounded-[14px] p-5 text-center text-xs text-(--color-text-secondary)">
          No credit movements recorded yet.
        </div>
      ) : (
        <div className="space-y-2">
          {ledger.map((entry) => {
            const positive = entry.delta >= 0;
            return (
              <div
                key={entry.id}
                className="voicey-glass-inner rounded-[14px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium text-(--color-text)">
                    {formatLedgerReason(entry)}
                  </div>
                  <div className="text-[11px] text-(--color-text-secondary) truncate">
                    {entry.note || formatShortDate(entry.created_at)}
                  </div>
                </div>

                <div className="text-right font-mono-tabular shrink-0">
                  <div
                    className={`font-semibold ${
                      positive ? 'text-(--color-success)' : 'text-(--color-text)'
                    }`}
                  >
                    {positive ? `+${entry.delta.toLocaleString()}` : entry.delta.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-(--color-text-tertiary)">
                    Bal: {entry.balance_after.toLocaleString()}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
