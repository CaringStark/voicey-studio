import React, { useCallback, useEffect, useState } from 'react';
import { CreditCard, Loader2, RefreshCw, Search } from 'lucide-react';
import type { AdminPaymentsResponse, PaymentStatus } from '../../../../../shared';
import { apiService } from '../../../services/api';
import { useToastStore } from '../../../stores/useToastStore';
import {
  formatAdminDate,
  formatAdminMoney,
  formatGatewayName,
  getPaymentBadgeClass,
} from './adminFormat';
import {
  AdminEmpty,
  AdminPageHeader,
  AdminPanel,
  AdminPagination,
  adminField,
  adminInner,
  adminTh,
} from './AdminKit';

const PAGE_SIZE = 25;

const STATUS_TABS: Array<{ id: '' | PaymentStatus; label: string }> = [
  { id: '', label: 'All' },
  { id: 'succeeded', label: 'Succeeded' },
  { id: 'pending', label: 'Pending' },
  { id: 'failed', label: 'Failed' },
  { id: 'expired', label: 'Expired' },
];

export const AdminPaymentsTab: React.FC = () => {
  const { showToast } = useToastStore();
  const [statusFilter, setStatusFilter] = useState<'' | PaymentStatus>('');
  const [queryInput, setQueryInput] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<AdminPaymentsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (status: '' | PaymentStatus, search: string, nextPage: number) => {
      setLoading(true);
      try {
        const res = await apiService.getAdminPayments({
          status,
          q: search,
          limit: PAGE_SIZE,
          offset: nextPage * PAGE_SIZE,
        });
        setData(res);
      } catch (err) {
        showToast({
          type: 'error',
          title: 'Unable to load payments',
          message: err instanceof Error ? err.message : 'Please try again.',
        });
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    let cancelled = false;
    void apiService
      .getAdminPayments({ status: statusFilter, q: query, limit: PAGE_SIZE, offset: page * PAGE_SIZE })
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (cancelled) return;
        showToast({
          type: 'error',
          title: 'Unable to load payments',
          message: err instanceof Error ? err.message : 'Please try again.',
        });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [statusFilter, query, page, showToast]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    if (queryInput.trim() === query) {
      void load(statusFilter, queryInput.trim(), 0);
    } else {
      setQuery(queryInput.trim());
    }
  };

  const handleStatus = (next: '' | PaymentStatus) => {
    setStatusFilter(next);
    setPage(0);
  };

  const counts = data?.status_counts;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Operations"
        title="Payments"
        description="Every top-up attempt across Squad, Bachs.io, and NexaPay, with gateway references and terminal status."
        actions={
          <button
            type="button"
            disabled={loading}
            onClick={() => void load(statusFilter, query, page)}
            className="voicey-glass-pill voicey-pressable voicey-focus-ring h-9 rounded-full px-3.5 text-xs font-semibold text-(--color-text) inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Payment status filter"
          className="voicey-glass-pill inline-flex w-full gap-1 overflow-x-auto rounded-full p-1 lg:w-fit"
        >
          {STATUS_TABS.map((tab) => {
            const count = counts
              ? tab.id === ''
                ? counts.all
                : counts[tab.id]
              : undefined;
            const selected = statusFilter === tab.id;
            return (
              <button
                key={tab.label}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => handleStatus(tab.id)}
                className={[
                  'h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors inline-flex',
                  selected
                    ? 'voicey-segment-active text-(--color-text)'
                    : 'text-(--color-text-secondary) hover:text-(--color-text)',
                ].join(' ')}
              >
                <span>{tab.label}</span>
                {typeof count === 'number' && (
                  <span
                    className={[
                      'rounded-full px-1.5 py-0.5 font-mono-tabular text-[10px]',
                      selected
                        ? 'bg-(--color-primary-soft) text-(--color-system-blue)'
                        : 'bg-(--seg-track-bg) text-(--color-text-secondary)',
                    ].join(' ')}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <div className="relative flex-1 lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--color-text-tertiary)" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search email, reference, or payment ID…"
              className={`${adminField} h-9 pl-9`}
            />
          </div>
          <button
            type="submit"
            className="voicey-glass-pill voicey-pressable voicey-focus-ring h-9 rounded-full px-3.5 text-xs font-semibold text-(--color-text) cursor-pointer"
          >
            Search
          </button>
        </form>
      </div>

      <AdminPanel
        title="Checkout ledger"
        description="Newest first. Amounts are shown in each payment's native currency."
        icon={CreditCard}
      >
        {loading && !data ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-(--color-text-secondary)">
            <Loader2 className="h-4 w-4 animate-spin text-(--color-system-blue)" />
            <span>Loading payments…</span>
          </div>
        ) : !data || data.payments.length === 0 ? (
          <AdminEmpty
            icon={CreditCard}
            title="No payments match this filter"
            hint="Try clearing the status filter or search term."
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[720px] border-collapse text-xs">
                <thead>
                  <tr className="border-b border-(--color-border)/60">
                    <th className={adminTh}>Customer</th>
                    <th className={adminTh}>Pack</th>
                    <th className={adminTh}>Gateway</th>
                    <th className={`${adminTh} text-right`}>Amount</th>
                    <th className={`${adminTh} text-right`}>Status</th>
                    <th className={`${adminTh} text-right`}>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {data.payments.map((payment) => (
                    <tr key={payment.id} className="border-b border-(--color-border)/35 last:border-0">
                      <td className="px-3 py-3">
                        <div className="max-w-[220px] truncate font-medium text-(--color-text)">
                          {payment.user_email || 'Unknown user'}
                        </div>
                        <div className="max-w-[220px] truncate font-mono-tabular text-[10px] text-(--color-text-tertiary)">
                          {payment.gateway_reference}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="text-(--color-text)">{payment.package_name}</div>
                        <div className="font-mono-tabular text-[10px] text-(--color-text-tertiary)">
                          +{payment.characters_granted.toLocaleString()} credits
                        </div>
                      </td>
                      <td className="px-3 py-3 text-(--color-text-secondary)">
                        {formatGatewayName(payment.gateway)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular font-semibold text-(--color-text)">
                        {formatAdminMoney(payment.amount_minor, payment.currency)}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${getPaymentBadgeClass(
                            payment.status
                          )}`}
                        >
                          {payment.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular text-[11px] text-(--color-text-secondary)">
                        {formatAdminDate(payment.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-2 sm:hidden">
              {data.payments.map((payment) => (
                <article key={payment.id} className={`${adminInner} space-y-2.5 p-3.5 text-xs`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-(--color-text)">
                        {payment.user_email || 'Unknown user'}
                      </div>
                      <div className="truncate font-mono-tabular text-[10px] text-(--color-text-tertiary)">
                        {payment.gateway_reference}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono-tabular font-semibold text-(--color-text)">
                      {formatAdminMoney(payment.amount_minor, payment.currency)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-(--color-text)">{payment.package_name}</div>
                      <div className="font-mono-tabular text-[10px] text-(--color-text-tertiary)">
                        {formatGatewayName(payment.gateway)} · +
                        {payment.characters_granted.toLocaleString()} credits
                      </div>
                    </div>
                    <span
                      className={`inline-block shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${getPaymentBadgeClass(
                        payment.status
                      )}`}
                    >
                      {payment.status}
                    </span>
                  </div>
                  <div className="border-t border-(--color-border)/50 pt-2 font-mono-tabular text-[10px] text-(--color-text-tertiary)">
                    {formatAdminDate(payment.created_at)}
                  </div>
                </article>
              ))}
            </div>

            <AdminPagination page={page} pageSize={PAGE_SIZE} total={data.total} onPage={setPage} />
          </>
        )}
      </AdminPanel>
    </div>
  );
};
