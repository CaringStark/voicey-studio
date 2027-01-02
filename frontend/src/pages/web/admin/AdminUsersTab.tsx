import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Coins,
  Loader2,
  RefreshCw,
  Search,
  Shield,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  AdminUserDetailResponse,
  AdminUserSort,
  AdminUserStatusFilter,
  AdminUserSummary,
  AdminUsersCounts,
} from '../../../../../shared';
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
import { AdminSheet } from './AdminSheet';
import {
  AdminEmpty,
  AdminPageHeader,
  AdminPagination,
  AdminTabs,
  adminCard,
  adminDangerBtn,
  adminField,
  adminGhostBtn,
  adminInner,
} from './AdminKit';

interface AdminUsersTabProps {
  currentAdminId: string;
  onDataChanged: () => Promise<void>;
}

type DetailTab = 'ledger' | 'payments' | 'jobs';

const PAGE_SIZE = 25;
const SEARCH_DEBOUNCE_MS = 300;

const STATUS_FILTERS: Array<{ id: AdminUserStatusFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'unverified', label: 'Unverified' },
  { id: 'suspended', label: 'Suspended' },
  { id: 'admin', label: 'Admins' },
];

const SORT_OPTIONS: Array<{ value: AdminUserSort; label: string }> = [
  { value: 'recent', label: 'Newest accounts' },
  { value: 'email', label: 'Email A → Z' },
  { value: 'balance', label: 'Highest balance' },
  { value: 'activity', label: 'Most characters generated' },
  { value: 'payments', label: 'Most payments' },
];

const EMPTY_COUNTS: AdminUsersCounts = {
  all: 0,
  active: 0,
  suspended: 0,
  unverified: 0,
  admin: 0,
};

function avatarInitials(email: string): string {
  const local = email.split('@')[0] || email;
  const parts = local.split(/[._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  }
  return local.slice(0, 2).toUpperCase();
}

function avatarTone(email: string): string {
  const tones = [
    'bg-(--color-primary-soft) text-(--color-system-blue)',
    'bg-(--color-success-soft) text-(--color-success)',
    'bg-(--color-warning-soft) text-(--color-warning)',
  ];
  let hash = 0;
  for (let i = 0; i < email.length; i += 1) {
    hash = (hash + email.charCodeAt(i)) % tones.length;
  }
  return tones[hash]!;
}

const UserCardSkeleton: React.FC = () => (
  <div className={`${adminCard} animate-pulse space-y-3 p-4`}>
    <div className="flex items-center gap-3">
      <span className="h-10 w-10 rounded-full bg-(--seg-track-bg)" />
      <div className="flex-1 space-y-1.5">
        <span className="block h-3 w-2/3 rounded bg-(--seg-track-bg)" />
        <span className="block h-2.5 w-1/3 rounded bg-(--seg-track-bg)" />
      </div>
    </div>
    <div className="h-9 rounded-xl bg-(--seg-track-bg)" />
    <div className="flex gap-2">
      <span className="h-5 w-16 rounded-full bg-(--seg-track-bg)" />
      <span className="h-5 w-16 rounded-full bg-(--seg-track-bg)" />
    </div>
  </div>
);

export const AdminUsersTab: React.FC<AdminUsersTabProps> = ({
  currentAdminId,
  onDataChanged,
}) => {
  const { showToast } = useToastStore();

  const [queryInput, setQueryInput] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<AdminUserStatusFilter>('all');
  const [sortBy, setSortBy] = useState<AdminUserSort>('recent');
  const [page, setPage] = useState(0);
  const [reloadTick, setReloadTick] = useState(0);

  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<AdminUsersCounts>(EMPTY_COUNTS);
  const [loadingList, setLoadingList] = useState(true);

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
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
  const [pendingStatusAction, setPendingStatusAction] = useState<'suspend' | 'unsuspend' | null>(
    null
  );
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const [isPurgeOpen, setIsPurgeOpen] = useState(false);
  const [isPurging, setIsPurging] = useState(false);

  // Debounce the search box before hitting the API.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(queryInput.trim());
      setPage(0);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [queryInput]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) setLoadingList(true);
      return apiService.getAdminUsers({
        q: query,
        status: statusFilter,
        sort: sortBy,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
    })
      .then((res) => {
        if (cancelled) return;
        setUsers(res.users);
        setTotal(res.total);
        setCounts(res.counts);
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
  }, [query, statusFilter, sortBy, page, reloadTick, showToast]);

  useEffect(() => {
    if (!selectedUserId) return undefined;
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
  }, [selectedUserId, reloadTick, showToast]);

  const openUser = (userId: string) => {
    if (userId !== selectedUserId) {
      setDetail(null);
      setDetailTab('ledger');
      setCreditMode('grant');
      setCreditAmountStr('2500');
      setCreditNote('');
      setStatusReason('');
    }
    setSelectedUserId(userId);
    setSheetOpen(true);
  };

  const closeSheet = () => {
    if (isAdjustingCredits || isUpdatingStatus || isPurging) return;
    setSheetOpen(false);
  };

  const reloadSelectedAndOverview = async () => {
    setReloadTick((tick) => tick + 1);
    await onDataChanged();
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
      setSheetOpen(false);
      setDetail(null);
      setSelectedUserId(null);
      setReloadTick((tick) => tick + 1);
      await onDataChanged();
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

  const filterCount = useMemo(() => {
    const map: Record<AdminUserStatusFilter, number> = {
      all: counts.all,
      active: counts.active,
      suspended: counts.suspended,
      unverified: counts.unverified,
      admin: counts.admin,
    };
    return map;
  }, [counts]);

  const detailTabs = useMemo(
    () =>
      detail
        ? [
            { id: 'ledger' as const, label: 'Ledger', count: detail.ledger.length },
            { id: 'payments' as const, label: 'Payments', count: detail.payments.length },
            { id: 'jobs' as const, label: 'Jobs', count: detail.recent_jobs.length },
          ]
        : [],
    [detail]
  );

  const sheetUser = detail?.user ?? users.find((u) => u.id === selectedUserId) ?? null;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Growth"
        title="Users & credits"
        description="Search accounts, inspect balances and activity, adjust credits with an audit note, and suspend or purge accounts."
        actions={
          <span className="voicey-glass-pill h-9 items-center gap-2 rounded-full px-3.5 font-mono-tabular text-[11px] text-(--color-text-secondary) inline-flex">
            Total accounts
            <strong className="font-semibold text-(--color-text)">
              {counts.all.toLocaleString()}
            </strong>
          </span>
        }
      />

      <section className={`${adminCard} space-y-3 p-4`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="Account status filter"
            className="voicey-glass-pill inline-flex w-full gap-1 overflow-x-auto rounded-full p-1 lg:w-fit"
          >
            {STATUS_FILTERS.map((filter) => {
              const selected = statusFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => {
                    setStatusFilter(filter.id);
                    setPage(0);
                  }}
                  className={[
                    'inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors',
                    selected
                      ? 'voicey-segment-active text-(--color-text)'
                      : 'text-(--color-text-secondary) hover:text-(--color-text)',
                  ].join(' ')}
                >
                  <span>{filter.label}</span>
                  <span
                    className={[
                      'rounded-full px-1.5 py-0.5 font-mono-tabular text-[10px]',
                      selected
                        ? 'bg-(--color-primary-soft) text-(--color-system-blue)'
                        : 'bg-(--seg-track-bg) text-(--color-text-secondary)',
                    ].join(' ')}
                  >
                    {filterCount[filter.id].toLocaleString()}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1 sm:w-72 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--color-text-tertiary)" />
              <input
                type="text"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="Search email or user ID…"
                aria-label="Search users by email or user ID"
                className={`${adminField} h-9 pl-9`}
              />
            </div>

            <div className="relative">
              <SlidersHorizontal className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-(--color-text-tertiary)" />
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as AdminUserSort);
                  setPage(0);
                }}
                aria-label="Sort users"
                className={`${adminField} h-9 w-48 cursor-pointer appearance-none pl-8 pr-7`}
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              disabled={loadingList}
              onClick={() => setReloadTick((tick) => tick + 1)}
              aria-label="Refresh users"
              className={`${adminGhostBtn} h-9 w-9 px-0`}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </section>

      {loadingList && users.length === 0 ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <UserCardSkeleton key={idx} />
          ))}
        </div>
      ) : users.length === 0 ? (
        <div className={`${adminCard} p-4 sm:p-5`}>
          <AdminEmpty
            icon={Users}
            title="No accounts match this filter"
            hint="Try clearing the search term or switching the status filter."
            action={
              queryInput || statusFilter !== 'all' ? (
                <button
                  type="button"
                  onClick={() => {
                    setQueryInput('');
                    setStatusFilter('all');
                    setPage(0);
                  }}
                  className={adminGhostBtn}
                >
                  Clear filters
                </button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {users.map((u) => {
              const active = sheetOpen && u.id === selectedUserId;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => openUser(u.id)}
                  className={[
                    `${adminCard} voicey-focus-ring group cursor-pointer p-4 text-left transition-colors`,
                    active
                      ? 'voicey-glass-featured border-(--color-system-blue)/45'
                      : 'hover:border-(--color-system-blue)/30',
                  ].join(' ')}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${avatarTone(u.email)}`}
                      aria-hidden="true"
                    >
                      {avatarInitials(u.email)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-(--color-text)">
                        {u.email}
                      </div>
                      <div className="mt-0.5 font-mono-tabular text-[10px] text-(--color-text-tertiary)">
                        Joined {formatAdminDate(u.created_at)}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-mono-tabular text-sm font-semibold text-(--color-system-blue)">
                        {u.character_balance.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-(--color-text-tertiary)">credits</div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px]">
                    {u.active_plan_tier && (
                      <span className="rounded-full bg-(--color-primary-soft) px-2 py-0.5 font-semibold text-(--color-system-blue)">
                        {u.active_plan_tier === 'pro_studio' ? 'Pro Studio' : 'Creator'}
                      </span>
                    )}
                    {u.role === 'admin' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-(--color-primary-soft) px-2 py-0.5 font-semibold text-(--color-system-blue)">
                        <Shield className="h-3 w-3" /> Admin
                      </span>
                    )}
                    {u.is_suspended ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-(--color-danger-soft) px-2 py-0.5 font-semibold text-(--color-danger)">
                        <Ban className="h-3 w-3" /> Suspended
                      </span>
                    ) : u.email_verified ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-(--color-success-soft) px-2 py-0.5 font-semibold text-(--color-success)">
                        <CheckCircle2 className="h-3 w-3" /> Verified
                      </span>
                    ) : (
                      <span className="rounded-full bg-(--color-warning-soft) px-2 py-0.5 font-semibold text-(--color-warning)">
                        Unverified
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-(--color-border)/50 pt-2.5 font-mono-tabular text-[10px] text-(--color-text-secondary)">
                    <span>{u.voice_count} voices</span>
                    <span>{u.job_count} jobs</span>
                    <span>{u.payment_count} payments</span>
                  </div>
                </button>
              );
            })}
          </div>

          <AdminPagination page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
        </>
      )}

      <AdminSheet
        open={sheetOpen}
        onClose={closeSheet}
        title={sheetUser?.email ?? 'User account'}
        subtitle={
          sheetUser
            ? `${sheetUser.character_balance.toLocaleString()} credits · ${
                sheetUser.role === 'admin' ? 'Admin' : 'Member'
              }`
            : undefined
        }
        icon={Users}
      >
        {!selectedUserId ? (
          <AdminEmpty
            icon={Users}
            title="Select an account"
            hint="Pick an account from the directory to inspect credit history and moderation actions."
          />
        ) : loadingDetail && !detail ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-(--color-text-secondary)">
            <Loader2 className="h-4 w-4 animate-spin text-(--color-system-blue)" />
            <span>Loading user profile…</span>
          </div>
        ) : !detail ? (
          <AdminEmpty icon={Users} title="Unable to inspect this account" />
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-(--color-border)/50 pb-4">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="break-all text-base font-semibold text-(--color-text)">
                    {detail.user.email}
                  </h3>
                  {detail.user.role === 'admin' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-(--color-primary-soft) px-2.5 py-0.5 text-[10px] font-semibold text-(--color-system-blue)">
                      <Shield className="h-3 w-3" /> Admin
                    </span>
                  )}
                  {detail.user.is_suspended && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-(--color-danger-soft) px-2.5 py-0.5 text-[10px] font-semibold text-(--color-danger)">
                      <Ban className="h-3 w-3" /> Suspended
                    </span>
                  )}
                  {!detail.user.email_verified && (
                    <span className="rounded-full bg-(--color-warning-soft) px-2.5 py-0.5 text-[10px] font-semibold text-(--color-warning)">
                      Unverified
                    </span>
                  )}
                </div>
                <div className="break-all font-mono-tabular text-[11px] text-(--color-text-tertiary)">
                  ID: {detail.user.id} · Joined {formatAdminDate(detail.user.created_at)}
                </div>
              </div>

              <div className={`${adminInner} shrink-0 px-3.5 py-2 text-right`}>
                <div className="text-[10px] text-(--color-text-secondary)">Current balance</div>
                <div className="font-mono-tabular text-lg font-semibold text-(--color-text)">
                  {detail.user.character_balance.toLocaleString()}
                </div>
                <div className="text-[10px] font-mono-tabular text-(--color-text-secondary)">
                  Plan: {(detail.user.plan_credits ?? 0).toLocaleString()} · Top-Up:{' '}
                  {(detail.user.topup_credits ?? detail.user.character_balance).toLocaleString()}
                </div>
                {detail.user.active_plan_tier && detail.user.active_plan_ends_at && (
                  <div className="text-[10px] text-(--color-system-blue) font-medium">
                    {detail.user.active_plan_tier === 'pro_studio' ? 'Pro Studio' : 'Creator'} · ends{' '}
                    {formatAdminDate(detail.user.active_plan_ends_at)}
                  </div>
                )}
                <div className="text-[10px] text-(--color-text-tertiary)">
                  {detail.user.total_chars_generated.toLocaleString()} generated total
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                ['Voices', detail.user.voice_count],
                ['Jobs', detail.user.job_count],
                ['Payments', detail.user.payment_count],
              ].map(([label, value]) => (
                <div key={label} className={`${adminInner} px-3 py-2.5 text-center`}>
                  <div className="font-mono-tabular text-sm font-semibold text-(--color-text)">
                    {Number(value).toLocaleString()}
                  </div>
                  <div className="mt-0.5 font-mono-tabular text-[10px] uppercase tracking-[0.1em] text-(--color-text-tertiary)">
                    {label}
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleSubmitCreditForm}
              className={`${adminInner} space-y-3 p-4`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-(--color-text)">
                  <Coins className="h-3.5 w-3.5 text-(--color-system-blue)" />
                  Manual credit adjustment
                </span>

                <div className="voicey-glass-pill inline-flex rounded-full p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setCreditMode('grant')}
                    className={[
                      'cursor-pointer rounded-full px-3 py-1 font-medium transition-colors',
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
                      'cursor-pointer rounded-full px-3 py-1 font-medium transition-colors',
                      creditMode === 'deduct'
                        ? 'bg-(--color-danger) text-white'
                        : 'text-(--color-text-secondary)',
                    ].join(' ')}
                  >
                    - Deduct
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="admin-credit-amount"
                    className="mb-1 block text-[11px] text-(--color-text-secondary)"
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
                    className={`${adminField} h-9 font-mono-tabular`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="admin-credit-note"
                    className="mb-1 block text-[11px] text-(--color-text-secondary)"
                  >
                    Mandatory audit reason note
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
                    className={`${adminField} h-9`}
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isAdjustingCredits}
                  className={[
                    'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold text-white transition-colors disabled:opacity-50',
                    creditMode === 'deduct'
                      ? 'bg-(--color-danger) hover:brightness-110'
                      : 'voicey-btn-accent voicey-pressable voicey-focus-ring',
                  ].join(' ')}
                >
                  {isAdjustingCredits && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{creditMode === 'deduct' ? 'Deduct Credits' : 'Grant Credits'}</span>
                </button>
              </div>
            </form>

            <div className={`${adminInner} space-y-3 p-4`}>
              <div>
                <div className="text-xs font-semibold text-(--color-text)">
                  Access &amp; data controls
                </div>
                <div className="text-[11px] text-(--color-text-secondary)">
                  {isSelfSelected
                    ? 'Self-suspension and self-purge are disabled for your own admin session.'
                    : 'Suspending revokes sessions immediately. Purging wipes R2 audio and records a payment snapshot.'}
                </div>
              </div>

              <input
                type="text"
                disabled={isSelfSelected || isUpdatingStatus}
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                placeholder="Optional suspension / restore audit note…"
                aria-label="Suspension or restore audit note"
                className={`${adminField} h-9 disabled:opacity-45`}
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isSelfSelected || isUpdatingStatus}
                  onClick={() =>
                    setPendingStatusAction(detail.user.is_suspended ? 'unsuspend' : 'suspend')
                  }
                  className={[
                    'voicey-pressable voicey-focus-ring inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45',
                    detail.user.is_suspended
                      ? 'bg-(--color-success) text-white hover:brightness-110'
                      : 'voicey-glass-pill text-(--color-warning) hover:brightness-110',
                  ].join(' ')}
                >
                  {detail.user.is_suspended ? (
                    <>
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>Restore Account</span>
                    </>
                  ) : (
                    <>
                      <Ban className="h-3.5 w-3.5" />
                      <span>Suspend Account</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isSelfSelected || isPurging}
                  onClick={() => setIsPurgeOpen(true)}
                  className={adminDangerBtn}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Purge User &amp; R2</span>
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <AdminTabs
                label="User activity views"
                value={detailTab}
                onChange={setDetailTab}
                tabs={detailTabs}
              />

              <div
                className={`${adminInner} max-h-72 divide-y divide-(--color-border)/40 overflow-y-auto p-3`}
              >
                {detailTab === 'ledger' &&
                  (detail.ledger.length === 0 ? (
                    <div className="py-6 text-center text-xs text-(--color-text-secondary)">
                      No credit ledger events.
                    </div>
                  ) : (
                    detail.ledger.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-2 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-(--color-text)">
                            {formatLedgerReasonLabel(entry.reason)}
                          </div>
                          {entry.note && (
                            <div className="truncate text-[11px] text-(--color-text-secondary)">
                              {entry.note}
                            </div>
                          )}
                          <div className="text-[10px] text-(--color-text-tertiary)">
                            {formatAdminDate(entry.created_at)}
                          </div>
                        </div>
                        <div className="shrink-0 text-right font-mono-tabular">
                          <div
                            className={
                              entry.delta >= 0
                                ? 'font-semibold text-(--color-success)'
                                : 'font-semibold text-(--color-danger)'
                            }
                          >
                            {entry.delta >= 0
                              ? `+${entry.delta.toLocaleString()}`
                              : entry.delta.toLocaleString()}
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
                      <div
                        key={payment.id}
                        className="flex items-center justify-between gap-2 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-(--color-text)">
                            {payment.package_name} · {formatGatewayName(payment.gateway)}
                          </div>
                          <div className="truncate font-mono-tabular text-[10px] text-(--color-text-tertiary)">
                            Ref: {payment.gateway_reference} ·{' '}
                            {formatAdminDate(payment.created_at)}
                          </div>
                        </div>
                        <div className="shrink-0 space-y-0.5 text-right">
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
                      <div
                        key={job.id}
                        className="flex items-center justify-between gap-2 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div
                            className={[
                              'truncate font-medium',
                              job.user_deleted_at
                                ? 'italic text-(--color-text-secondary)'
                                : 'text-(--color-text)',
                            ].join(' ')}
                          >
                            {job.text_preview || job.voice_name}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-1.5 text-[10px] text-(--color-text-tertiary)">
                            <span>
                              {job.voice_name} · {job.char_count} chars ·{' '}
                              {formatAdminDate(job.created_at)}
                            </span>
                            {job.user_deleted_at && (
                              <span>· Deleted {formatAdminDate(job.user_deleted_at)}</span>
                            )}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {job.user_deleted_at && (
                            <span className="rounded-full border border-(--color-border) bg-(--color-surface-muted) px-2 py-0.5 text-[10px] font-semibold text-(--color-text-secondary)">
                              Deleted by user
                            </span>
                          )}
                          <span
                            className={[
                              'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize',
                              job.status === 'completed'
                                ? 'bg-(--color-success-soft) text-(--color-success)'
                                : job.status === 'failed'
                                  ? 'bg-(--color-danger-soft) text-(--color-danger)'
                                  : 'bg-(--color-warning-soft) text-(--color-warning)',
                            ].join(' ')}
                          >
                            {job.status === 'completed' && <CheckCircle2 className="h-3 w-3" />}
                            {job.status}
                          </span>
                        </div>
                      </div>
                    ))
                  ))}
              </div>
            </div>
          </div>
        )}
      </AdminSheet>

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
