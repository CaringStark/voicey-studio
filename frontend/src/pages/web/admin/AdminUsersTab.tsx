import React, { useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Coins,
  Loader2,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import type { AdminUserDetailResponse, AdminUserSummary } from '../../../../../shared';
import { ConfirmDialog } from '../../../components/common/ConfirmDialog';
import { apiService } from '../../../services/api';
import { useToastStore } from '../../../stores/useToastStore';
import {
  formatAdminDate,
  formatAdminMoney,
  formatGatewayName,
  formatLedgerReasonLabel,
  getPaymentBadgeClass,
} from './adminFormat';

interface AdminUsersTabProps {
  currentAdminId: string;
  onDataChanged: () => Promise<void>;
}

type DetailTab = 'ledger' | 'payments' | 'jobs';

export const AdminUsersTab: React.FC<AdminUsersTabProps> = ({
  currentAdminId,
  onDataChanged,
}) => {
  const { showToast } = useToastStore();

  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminUserDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailTab, setDetailTab] = useState<DetailTab>('ledger');

  const [creditMode, setCreditMode] = useState<'grant' | 'deduct'>('grant');
  const [creditAmountStr, setCreditAmountStr] = useState('2500');
  const [creditNote, setCreditNote] = useState('');
  const [isAdjustingCredits, setIsAdjustingCredits] = useState(false);
  const [pendingDeductConfirm, setPendingDeductConfirm] = useState<{
    delta: number;
    note: string;
  } | null>(null);

  const [statusReason, setStatusReason] = useState('');
  const [pendingStatusAction, setPendingStatusAction] = useState<'suspend' | 'unsuspend' | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const [isPurgeOpen, setIsPurgeOpen] = useState(false);
  const [isPurging, setIsPurging] = useState(false);

  const fetchUsersList = async (searchTerm: string, preserveSelection = true) => {
    setLoadingList(true);
    try {
      const res = await apiService.getAdminUsers(searchTerm, 50);
      setUsers(res.users);
      if (!preserveSelection || !res.users.some((u) => u.id === selectedUserId)) {
        setSelectedUserId(res.users[0]?.id ?? null);
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Unable to load users',
        message: err instanceof Error ? err.message : 'Try refreshing again.',
      });
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    void apiService
      .getAdminUsers('', 50)
      .then((res) => {
        if (cancelled) return;
        setUsers(res.users);
        setSelectedUserId((prev) =>
          prev && res.users.some((u) => u.id === prev) ? prev : (res.users[0]?.id ?? null)
        );
      })
      .catch((err) => {
        if (cancelled) return;
        showToast({
          type: 'error',
          title: 'Unable to load users',
          message: err instanceof Error ? err.message : 'Please try again.',
        });
      })
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });

    return () => {
      cancelled = true;
    };
  }, [showToast]);

  useEffect(() => {
    if (!selectedUserId) {
      return;
    }

    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) setLoadingDetail(true);
      return apiService.getAdminUserDetail(selectedUserId);
    })
      .then((res) => {
        if (!cancelled) setDetail(res);
      })
      .catch((err) => {
        if (cancelled) return;
        setDetail(null);
        showToast({
          type: 'error',
          title: 'Unable to load user detail',
          message: err instanceof Error ? err.message : 'Please try again.',
        });
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedUserId, showToast]);

  const reloadSelectedAndOverview = async () => {
    await Promise.all([
      fetchUsersList(query, true),
      selectedUserId
        ? apiService.getAdminUserDetail(selectedUserId).then((res) => setDetail(res))
        : Promise.resolve(),
      onDataChanged(),
    ]);
  };

  const executeCreditAdjustment = async (delta: number, note: string) => {
    if (!detail) return;
    setIsAdjustingCredits(true);
    try {
      const res = await apiService.adjustAdminUserCredits(detail.user.id, { delta, note });
      showToast({
        type: 'success',
        title: delta > 0 ? 'Credits Granted' : 'Credits Deducted',
        message: `New balance: ${res.character_balance.toLocaleString()} chars.`,
      });
      setCreditNote('');
      setPendingDeductConfirm(null);
      await reloadSelectedAndOverview();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Credit adjustment failed',
        message: err instanceof Error ? err.message : 'Please verify amount and note.',
      });
    } finally {
      setIsAdjustingCredits(false);
    }
  };

  const handleSubmitCreditForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || isAdjustingCredits) return;

    const amount = Number.parseInt(creditAmountStr, 10);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast({ type: 'error', title: 'Enter a positive integer credit amount.' });
      return;
    }

    const note = creditNote.trim();
    if (note.length < 3) {
      showToast({
        type: 'error',
        title: 'Audit reason required',
        message: 'Provide at least 3 characters explaining this credit adjustment.',
      });
      return;
    }

    const signedDelta = creditMode === 'deduct' ? -amount : amount;
    if (creditMode === 'deduct') {
      setPendingDeductConfirm({ delta: signedDelta, note });
      return;
    }

    void executeCreditAdjustment(signedDelta, note);
  };

  const handleConfirmStatusChange = async () => {
    if (!detail || !pendingStatusAction) return;
    const suspend = pendingStatusAction === 'suspend';
    setIsUpdatingStatus(true);
    try {
      await apiService.updateAdminUserStatus(detail.user.id, {
        is_suspended: suspend,
        reason: statusReason.trim() || undefined,
      });
      showToast({
        type: 'success',
        title: suspend ? 'Account Suspended' : 'Account Restored',
        message: suspend
          ? `${detail.user.email} is locked out and active sessions were revoked.`
          : `${detail.user.email} can sign in again.`,
      });
      setStatusReason('');
      setPendingStatusAction(null);
      await reloadSelectedAndOverview();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Status update failed',
        message: err instanceof Error ? err.message : 'Unable to update status.',
      });
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleConfirmPurge = async () => {
    if (!detail) return;
    const targetEmail = detail.user.email;
    setIsPurging(true);
    try {
      const res = await apiService.purgeAdminUser(detail.user.id, targetEmail);
      showToast({
        type: 'success',
        title: 'Account Purged',
        message: `Removed ${res.email}, deleted ${res.deleted_r2_objects} R2 object(s), and preserved payment audit snapshot.`,
      });
      setIsPurgeOpen(false);
      setDetail(null);
      setSelectedUserId(null);
      await Promise.all([fetchUsersList(query, false), onDataChanged()]);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Account purge failed',
        message: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setIsPurging(false);
    }
  };

  const isSelfSelected = detail?.user.id === currentAdminId;

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void fetchUsersList(query, false);
        }}
        className="voicey-glass-card rounded-[18px] p-3 flex flex-wrap items-center gap-2.5"
      >
        <div className="flex-1 min-w-55 relative">
          <Search className="w-4 h-4 text-(--color-text-tertiary) absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search users by email or user ID…"
            className="w-full rounded-xl pl-9 pr-3 py-2 text-xs bg-(--color-surface-muted) border border-(--color-border) text-(--color-text) placeholder:text-(--color-text-tertiary) focus:outline-none focus:border-(--color-system-blue)"
          />
        </div>
        <button
          type="submit"
          disabled={loadingList}
          className="rounded-full bg-(--color-primary) hover:bg-(--color-primary-hover) text-white px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-50"
        >
          Search
        </button>
        <button
          type="button"
          disabled={loadingList}
          onClick={() => {
            setQuery('');
            void fetchUsersList('', false);
          }}
          className="voicey-glass-pill rounded-full px-3.5 py-2 text-xs font-medium text-(--color-text) inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
          <span>Reset</span>
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Directory List */}
        <section className="lg:col-span-5 voicey-glass-card rounded-[22px] p-3 sm:p-4 space-y-2 max-h-170 overflow-y-auto">
          <div className="flex items-center justify-between px-1 pb-2 border-b border-(--color-border)/45">
            <span className="text-xs font-semibold text-(--color-text) inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-(--color-system-blue)" />
              Directory ({users.length})
            </span>
          </div>

          {loadingList ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-(--color-text-secondary)">
              <Loader2 className="w-4 h-4 animate-spin text-(--color-system-blue)" />
              <span>Loading accounts…</span>
            </div>
          ) : users.length === 0 ? (
            <div className="py-10 text-center text-xs text-(--color-text-secondary)">
              No accounts matched your search.
            </div>
          ) : (
            <div className="space-y-1.5">
              {users.map((u) => {
                const selected = u.id === selectedUserId;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setSelectedUserId(u.id)}
                    className={[
                      'w-full text-left rounded-[14px] p-3 transition-all cursor-pointer border',
                      selected
                        ? 'voicey-glass-featured border-(--color-system-blue)/45'
                        : 'voicey-glass-inner border-transparent hover:border-(--color-border)',
                    ].join(' ')}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-(--color-text) truncate">
                        {u.email}
                      </span>
                      <span className="font-mono-tabular text-xs font-semibold text-(--color-system-blue) shrink-0">
                        {u.character_balance.toLocaleString()}
                      </span>
                    </div>

                    <div className="flex items-center flex-wrap gap-1.5 mt-1.5 text-[10px]">
                      {u.role === 'admin' && (
                        <span className="rounded-full px-2 py-0.5 font-semibold bg-(--color-primary-soft) text-(--color-system-blue)">
                          Admin
                        </span>
                      )}
                      {u.is_suspended ? (
                        <span className="rounded-full px-2 py-0.5 font-semibold bg-(--color-danger-soft) text-(--color-danger)">
                          Suspended
                        </span>
                      ) : u.email_verified ? (
                        <span className="rounded-full px-2 py-0.5 font-semibold bg-(--color-success-soft) text-(--color-success)">
                          Verified
                        </span>
                      ) : (
                        <span className="rounded-full px-2 py-0.5 font-semibold bg-(--color-warning-soft) text-(--color-warning)">
                          Unverified
                        </span>
                      )}
                      <span className="text-(--color-text-tertiary) ml-auto">
                        {u.voice_count}v · {u.job_count}j · {u.payment_count}p
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right User Inspector */}
        <section className="lg:col-span-7 voicey-glass-card rounded-[22px] p-4 sm:p-5 space-y-5">
          {!selectedUserId ? (
            <div className="py-12 text-center text-xs text-(--color-text-secondary)">
              Select a user account to inspect credit history and moderation actions.
            </div>
          ) : loadingDetail ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-(--color-text-secondary)">
              <Loader2 className="w-4 h-4 animate-spin text-(--color-system-blue)" />
              <span>Loading user profile…</span>
            </div>
          ) : !detail ? (
            <div className="py-12 text-center text-xs text-(--color-text-secondary)">
              Unable to inspect selected user.
            </div>
          ) : (
            <>
              {/* Header Info */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-(--color-border)/50">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-semibold text-(--color-text) break-all">
                      {detail.user.email}
                    </h3>
                    {detail.user.role === 'admin' && (
                      <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold bg-(--color-primary-soft) text-(--color-system-blue)">
                        <Shield className="w-3 h-3" /> Admin
                      </span>
                    )}
                    {detail.user.is_suspended && (
                      <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold bg-(--color-danger-soft) text-(--color-danger)">
                        <Ban className="w-3 h-3" /> Suspended
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-(--color-text-tertiary) break-all">
                    ID: {detail.user.id} · Joined {formatAdminDate(detail.user.created_at)}
                  </div>
                </div>

                <div className="voicey-glass-inner rounded-[14px] px-3.5 py-2 text-right shrink-0">
                  <div className="text-[10px] text-(--color-text-secondary)">Current Balance</div>
                  <div className="text-lg font-semibold font-mono-tabular text-(--color-text)">
                    {detail.user.character_balance.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-(--color-text-tertiary)">
                    {detail.user.total_chars_generated.toLocaleString()} generated total
                  </div>
                </div>
              </div>

              {/* Manual Credit Adjustment */}
              <form
                onSubmit={handleSubmitCreditForm}
                className="voicey-glass-inner rounded-[18px] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-(--color-text) inline-flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 text-(--color-system-blue)" />
                    Manual Credit Adjustment
                  </span>

                  <div className="voicey-glass-pill rounded-full p-0.5 inline-flex text-[11px]">
                    <button
                      type="button"
                      onClick={() => setCreditMode('grant')}
                      className={[
                        'rounded-full px-3 py-1 font-medium cursor-pointer transition-colors',
                        creditMode === 'grant'
                          ? 'bg-(--color-success) text-white'
                          : 'text-(--color-text-secondary)',
                      ].join(' ')}
                    >
                      + Grant
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreditMode('deduct')}
                      className={[
                        'rounded-full px-3 py-1 font-medium cursor-pointer transition-colors',
                        creditMode === 'deduct'
                          ? 'bg-(--color-danger) text-white'
                          : 'text-(--color-text-secondary)',
                      ].join(' ')}
                    >
                      - Deduct
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label
                      htmlFor="admin-credit-amount"
                      className="block text-[11px] text-(--color-text-secondary) mb-1"
                    >
                      Characters
                    </label>
                    <input
                      id="admin-credit-amount"
                      type="number"
                      min={1}
                      max={10000000}
                      required
                      disabled={isAdjustingCredits}
                      value={creditAmountStr}
                      onChange={(e) => setCreditAmountStr(e.target.value)}
                      className="w-full rounded-[10px] px-3 py-2 text-xs font-mono-tabular bg-(--color-surface-muted) border border-(--color-border) text-(--color-text) focus:outline-none focus:border-(--color-system-blue)"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="admin-credit-note"
                      className="block text-[11px] text-(--color-text-secondary) mb-1"
                    >
                      Mandatory Audit Reason Note
                    </label>
                    <input
                      id="admin-credit-note"
                      type="text"
                      minLength={3}
                      maxLength={300}
                      required
                      disabled={isAdjustingCredits}
                      value={creditNote}
                      onChange={(e) => setCreditNote(e.target.value)}
                      placeholder="e.g. Support compensation for failed checkout #..."
                      className="w-full rounded-[10px] px-3 py-2 text-xs bg-(--color-surface-muted) border border-(--color-border) text-(--color-text) placeholder:text-(--color-text-tertiary) focus:outline-none focus:border-(--color-system-blue)"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isAdjustingCredits}
                    className={[
                      'rounded-full px-4 py-1.5 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50',
                      creditMode === 'deduct'
                        ? 'bg-(--color-danger) hover:brightness-110'
                        : 'bg-(--color-primary) hover:bg-(--color-primary-hover)',
                    ].join(' ')}
                  >
                    {isAdjustingCredits && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{creditMode === 'deduct' ? 'Deduct Credits' : 'Grant Credits'}</span>
                  </button>
                </div>
              </form>

              {/* Suspension & Purge Controls */}
              <div className="voicey-glass-inner rounded-[18px] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-(--color-text)">
                      Access &amp; Data Controls
                    </div>
                    <div className="text-[11px] text-(--color-text-secondary)">
                      {isSelfSelected
                        ? 'Self-suspension and self-purge are disabled for your own admin session.'
                        : 'Suspending revokes sessions immediately. Purging wipes R2 audio and records a payment snapshot.'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    disabled={isSelfSelected || isUpdatingStatus}
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                    placeholder="Optional suspension / restore audit note…"
                    className="flex-1 min-w-50 rounded-[10px] px-3 py-1.5 text-xs bg-(--color-surface-muted) border border-(--color-border) text-(--color-text) placeholder:text-(--color-text-tertiary) focus:outline-none focus:border-(--color-system-blue) disabled:opacity-45"
                  />

                  <button
                    type="button"
                    disabled={isSelfSelected || isUpdatingStatus}
                    onClick={() =>
                      setPendingStatusAction(detail.user.is_suspended ? 'unsuspend' : 'suspend')
                    }
                    className={[
                      'rounded-full px-3.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed',
                      detail.user.is_suspended
                        ? 'bg-(--color-success) text-white hover:brightness-110'
                        : 'voicey-glass-pill text-(--color-warning) hover:brightness-110',
                    ].join(' ')}
                  >
                    {detail.user.is_suspended ? (
                      <>
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Restore Account</span>
                      </>
                    ) : (
                      <>
                        <Ban className="w-3.5 h-3.5" />
                        <span>Suspend Account</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isSelfSelected || isPurging}
                    onClick={() => setIsPurgeOpen(true)}
                    className="rounded-full bg-(--color-danger-soft) border border-(--color-danger)/35 text-(--color-danger) hover:bg-(--color-danger) hover:text-white px-3.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Purge User &amp; R2</span>
                  </button>
                </div>
              </div>

              {/* User Ledger / Payments / Jobs */}
              <div className="space-y-3">
                <div className="voicey-glass-pill rounded-full p-1 inline-flex items-center gap-1 text-xs">
                  {(
                    [
                      ['ledger', `Credit Ledger (${detail.ledger.length})`],
                      ['payments', `Payments (${detail.payments.length})`],
                      ['jobs', `Jobs (${detail.recent_jobs.length})`],
                    ] as const
                  ).map(([tabKey, label]) => (
                    <button
                      key={tabKey}
                      type="button"
                      onClick={() => setDetailTab(tabKey)}
                      className={[
                        'rounded-full px-3 py-1 font-medium cursor-pointer transition-all',
                        detailTab === tabKey
                          ? 'voicey-segment-active text-(--color-text)'
                          : 'text-(--color-text-secondary)',
                      ].join(' ')}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="voicey-glass-inner rounded-2xl p-3 max-h-72 overflow-y-auto divide-y divide-(--color-border)/40">
                  {detailTab === 'ledger' &&
                    (detail.ledger.length === 0 ? (
                      <div className="py-6 text-center text-xs text-(--color-text-secondary)">
                        No credit ledger events.
                      </div>
                    ) : (
                      detail.ledger.map((entry) => (
                        <div key={entry.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-medium text-(--color-text)">
                              {formatLedgerReasonLabel(entry.reason)}
                            </div>
                            {entry.note && (
                              <div className="text-[11px] text-(--color-text-secondary) truncate">
                                {entry.note}
                              </div>
                            )}
                            <div className="text-[10px] text-(--color-text-tertiary)">
                              {formatAdminDate(entry.created_at)}
                            </div>
                          </div>
                          <div className="text-right font-mono-tabular shrink-0">
                            <div
                              className={
                                entry.delta >= 0
                                  ? 'text-(--color-success) font-semibold'
                                  : 'text-(--color-danger) font-semibold'
                              }
                            >
                              {entry.delta >= 0 ? `+${entry.delta.toLocaleString()}` : entry.delta.toLocaleString()}
                            </div>
                            <div className="text-[10px] text-(--color-text-tertiary)">
                              Bal: {entry.balance_after.toLocaleString()}
                            </div>
                          </div>
                        </div>
                      ))
                    ))}

                  {detailTab === 'payments' &&
                    (detail.payments.length === 0 ? (
                      <div className="py-6 text-center text-xs text-(--color-text-secondary)">
                        No payment history for this account.
                      </div>
                    ) : (
                      detail.payments.map((payment) => (
                        <div key={payment.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-medium text-(--color-text)">
                              {payment.package_name} · {formatGatewayName(payment.gateway)}
                            </div>
                            <div className="text-[10px] font-mono-tabular text-(--color-text-tertiary) truncate">
                              Ref: {payment.gateway_reference} · {formatAdminDate(payment.created_at)}
                            </div>
                          </div>
                          <div className="text-right shrink-0 space-y-0.5">
                            <div className="font-mono-tabular font-semibold text-(--color-text)">
                              {formatAdminMoney(payment.amount_minor, payment.currency)}
                            </div>
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${getPaymentBadgeClass(
                                payment.status
                              )}`}
                            >
                              {payment.status}
                            </span>
                          </div>
                        </div>
                      ))
                    ))}

                  {detailTab === 'jobs' &&
                    (detail.recent_jobs.length === 0 ? (
                      <div className="py-6 text-center text-xs text-(--color-text-secondary)">
                        No synthesis jobs recorded.
                      </div>
                    ) : (
                      detail.recent_jobs.map((job) => (
                        <div key={job.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div
                              className={[
                                'font-medium truncate',
                                job.user_deleted_at
                                  ? 'text-(--color-text-secondary) italic'
                                  : 'text-(--color-text)',
                              ].join(' ')}
                            >
                              {job.text_preview || job.voice_name}
                            </div>
                            <div className="text-[10px] text-(--color-text-tertiary) flex flex-wrap items-center gap-x-1.5">
                              <span>
                                {job.voice_name} · {job.char_count} chars · {formatAdminDate(job.created_at)}
                              </span>
                              {job.user_deleted_at && (
                                <span>· Deleted {formatAdminDate(job.user_deleted_at)}</span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {job.user_deleted_at && (
                              <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold bg-(--color-surface-muted) border border-(--color-border) text-(--color-text-secondary)">
                                Deleted by user
                              </span>
                            )}
                            <span
                              className={[
                                'rounded-full px-2 py-0.5 text-[10px] font-semibold inline-flex items-center gap-1 capitalize',
                                job.status === 'completed'
                                  ? 'bg-(--color-success-soft) text-(--color-success)'
                                  : job.status === 'failed'
                                    ? 'bg-(--color-danger-soft) text-(--color-danger)'
                                    : 'bg-(--color-warning-soft) text-(--color-warning)',
                              ].join(' ')}
                            >
                              {job.status === 'completed' && <CheckCircle2 className="w-3 h-3" />}
                              {job.status}
                            </span>
                          </div>
                        </div>
                      ))
                    ))}
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Confirm Credit Deduction */}
      <ConfirmDialog
        isOpen={pendingDeductConfirm !== null}
        title="Confirm Credit Deduction?"
        confirmLabel="Deduct Credits"
        confirmingLabel="Applying…"
        destructive
        isConfirming={isAdjustingCredits}
        description={
          pendingDeductConfirm && detail
            ? `Deduct ${Math.abs(pendingDeductConfirm.delta).toLocaleString()} characters from ${
                detail.user.email
              }? Note: "${pendingDeductConfirm.note}"`
            : ''
        }
        onCancel={() => {
          if (!isAdjustingCredits) setPendingDeductConfirm(null);
        }}
        onConfirm={() => {
          if (pendingDeductConfirm) {
            return executeCreditAdjustment(
              pendingDeductConfirm.delta,
              pendingDeductConfirm.note
            );
          }
        }}
      />

      {/* Confirm Suspend / Restore */}
      <ConfirmDialog
        isOpen={pendingStatusAction !== null}
        title={pendingStatusAction === 'suspend' ? 'Suspend User Account?' : 'Restore User Account?'}
        confirmLabel={pendingStatusAction === 'suspend' ? 'Suspend Account' : 'Restore Account'}
        confirmingLabel="Updating…"
        destructive={pendingStatusAction === 'suspend'}
        isConfirming={isUpdatingStatus}
        description={
          detail
            ? pendingStatusAction === 'suspend'
              ? `Immediately revoke all active sessions and block ${detail.user.email} from signing in or calling protected APIs.`
              : `Re-enable login and API access for ${detail.user.email}.`
            : ''
        }
        onCancel={() => {
          if (!isUpdatingStatus) setPendingStatusAction(null);
        }}
        onConfirm={handleConfirmStatusChange}
      />

      {/* Audit-Snapshotted Hard Purge with Exact Email Confirmation */}
      <ConfirmDialog
        isOpen={isPurgeOpen}
        title="Permanently Purge Account & Media?"
        confirmLabel="Purge Account & Media"
        confirmingLabel="Purging…"
        destructive
        isConfirming={isPurging}
        confirmTextMatch={detail?.user.email}
        confirmInputLabel={
          detail
            ? `Type "${detail.user.email}" to confirm permanent R2 wipe & D1 purge:`
            : undefined
        }
        description={
          detail
            ? `This permanently deletes ${detail.user.email}, wipes all R2 cloned voices & generated audio files, and preserves their payment/balance summary in admin_audit_logs.`
            : ''
        }
        onCancel={() => {
          if (!isPurging) setIsPurgeOpen(false);
        }}
        onConfirm={handleConfirmPurge}
      />
    </div>
  );
};
