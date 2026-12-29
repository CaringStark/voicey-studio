import React, { useCallback, useEffect, useState } from 'react';
import {
  Filter,
  History,
  Loader2,
  RefreshCw,
  ScrollText,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type {
  AdminAuditLogRecord,
  AdminAuditLogsResponse,
  AdminSessionsResponse,
} from '../../../../../shared';
import { apiService } from '../../../services/api';
import { useToastStore } from '../../../stores/useToastStore';
import { formatAdminDate } from './adminFormat';
import { AdminSheet } from './AdminSheet';
import {
  AdminEmpty,
  AdminPageHeader,
  AdminPanel,
  AdminPagination,
  AdminTabs,
  adminField,
  adminInner,
  adminTh,
} from './AdminKit';

const PAGE_SIZE = 25;

type AuditView = 'staff_audit' | 'sessions';

const AUDIT_VIEW_TABS: Array<{
  id: AuditView;
  label: string;
  icon: typeof ShieldCheck;
}> = [
  { id: 'staff_audit', label: 'Staff audit', icon: ShieldCheck },
  { id: 'sessions', label: 'Login sessions', icon: History },
];

const ACTION_LABEL_OVERRIDES: Record<string, string> = {
  'credits.adjust': 'Credit adjustment',
  'user.suspend': 'Suspend account',
  'user.unsuspend': 'Restore account',
  'user.purge': 'Purge account',
  'settings.update': 'Settings update',
  'abuse_report.update': 'Abuse report update',
  'promo_code.create': 'Promo create',
  'promo_code.update': 'Promo update',
};

function actionLabel(action: string): string {
  return ACTION_LABEL_OVERRIDES[action] || action;
}

function sessionState(session: {
  revoked_at: string | null;
  expires_at: string;
  created_at: string;
}): 'active' | 'revoked' | 'expired' {
  if (session.revoked_at) return 'revoked';
  if (session.expires_at && session.expires_at <= new Date().toISOString()) return 'expired';
  return 'active';
}

export const AdminAuditTab: React.FC = () => {
  const { showToast } = useToastStore();
  const [view, setView] = useState<AuditView>('staff_audit');

  // Staff audit state
  const [auditData, setAuditData] = useState<AdminAuditLogsResponse | null>(null);
  const [auditLoading, setAuditLoading] = useState(true);
  const [auditPage, setAuditPage] = useState(0);
  const [actionFilter, setActionFilter] = useState('');
  const [auditQueryInput, setAuditQueryInput] = useState('');
  const [auditQuery, setAuditQuery] = useState('');
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
  const [logSheetOpen, setLogSheetOpen] = useState(false);

  // Sessions state
  const [sessionsData, setSessionsData] = useState<AdminSessionsResponse | null>(null);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionsPage, setSessionsPage] = useState(0);
  const [sessionStateFilter, setSessionStateFilter] = useState<'' | 'active' | 'revoked' | 'expired'>('');

  const loadAudit = useCallback(
    async (action: string, q: string, page: number) => {
      setAuditLoading(true);
      try {
        const res = await apiService.getAdminAuditLogs({
          action,
          q,
          limit: PAGE_SIZE,
          offset: page * PAGE_SIZE,
        });
        setAuditData(res);
        setSelectedLogId((prev) => {
          if (prev && res.logs.some((log) => log.id === prev)) return prev;
          return res.logs[0]?.id ?? null;
        });
      } catch (err) {
        showToast({
          type: 'error',
          title: 'Unable to load audit logs',
          message: err instanceof Error ? err.message : 'Please try again.',
        });
      } finally {
        setAuditLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (view !== 'staff_audit') return undefined;
    let cancelled = false;
    void apiService
      .getAdminAuditLogs({
        action: actionFilter,
        q: auditQuery,
        limit: PAGE_SIZE,
        offset: auditPage * PAGE_SIZE,
      })
      .then((res) => {
        if (cancelled) return;
        setAuditData(res);
        setSelectedLogId((prev) => {
          if (prev && res.logs.some((log) => log.id === prev)) return prev;
          return res.logs[0]?.id ?? null;
        });
      })
      .catch((err) => {
        if (cancelled) return;
        showToast({
          type: 'error',
          title: 'Unable to load audit logs',
          message: err instanceof Error ? err.message : 'Please try again.',
        });
      })
      .finally(() => {
        if (!cancelled) setAuditLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [view, actionFilter, auditQuery, auditPage, showToast]);

  useEffect(() => {
    if (view !== 'sessions') return undefined;
    let cancelled = false;
    void apiService
      .getAdminSessions({
        state: sessionStateFilter,
        limit: PAGE_SIZE,
        offset: sessionsPage * PAGE_SIZE,
      })
      .then((res) => {
        if (!cancelled) setSessionsData(res);
      })
      .catch((err) => {
        if (cancelled) return;
        showToast({
          type: 'error',
          title: 'Unable to load sessions',
          message: err instanceof Error ? err.message : 'Please try again.',
        });
      })
      .finally(() => {
        if (!cancelled) setSessionsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [view, sessionStateFilter, sessionsPage, showToast]);

  const handleAuditSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setAuditPage(0);
    const next = auditQueryInput.trim();
    if (next === auditQuery) {
      void loadAudit(actionFilter, next, 0);
    } else {
      setAuditQuery(next);
    }
  };

  const selectedLog: AdminAuditLogRecord | undefined = auditData?.logs.find(
    (log) => log.id === selectedLogId
  );

  const renderLogInspector = (log: AdminAuditLogRecord) => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-(--color-primary-soft) px-2.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-(--color-system-blue)">
              {log.action}
            </span>
            <span className="text-xs font-semibold text-(--color-text)">
              {actionLabel(log.action)}
            </span>
          </div>
          <div className="break-all font-mono-tabular text-[11px] text-(--color-text-tertiary)">
            {log.id}
          </div>
        </div>
        <span className="shrink-0 font-mono-tabular text-[11px] text-(--color-text-secondary)">
          {formatAdminDate(log.created_at)}
        </span>
      </div>

      <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className={`${adminInner} p-3`}>
          <dt className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.12em] text-(--color-text-tertiary)">
            Actor
          </dt>
          <dd className="mt-1 break-all text-xs font-medium text-(--color-text)">
            {log.actor_email}
          </dd>
          <dd className="mt-0.5 break-all font-mono-tabular text-[10px] text-(--color-text-tertiary)">
            {log.actor_user_id}
          </dd>
        </div>
        <div className={`${adminInner} p-3`}>
          <dt className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.12em] text-(--color-text-tertiary)">
            Target
          </dt>
          <dd className="mt-1 break-all font-mono-tabular text-xs font-medium text-(--color-text)">
            {log.target_user_id || 'Platform-wide'}
          </dd>
        </div>
      </dl>

      <div>
        <div className="mb-1.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.12em] text-(--color-text-tertiary)">
          Details payload
        </div>
        <pre className="max-h-72 overflow-auto rounded-xl border border-(--color-border)/70 bg-(--color-surface-muted) p-3.5 font-mono-tabular text-[11px] leading-relaxed text-(--color-text-secondary)">
          {JSON.stringify(log.details, null, 2)}
        </pre>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="System"
        title="Security & audit"
        description="Immutable staff actions and every login session issued by the cloud API."
        actions={
          <button
            type="button"
            disabled={view === 'staff_audit' ? auditLoading : sessionsLoading}
            onClick={() =>
              view === 'staff_audit'
                ? void loadAudit(actionFilter, auditQuery, auditPage)
                : void apiService
                    .getAdminSessions({
                      state: sessionStateFilter,
                      limit: PAGE_SIZE,
                      offset: sessionsPage * PAGE_SIZE,
                    })
                    .then((res) => setSessionsData(res))
                    .catch(() => {})
            }
            className="voicey-glass-pill voicey-pressable voicey-focus-ring h-9 rounded-full px-3.5 text-xs font-semibold text-(--color-text) inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                (view === 'staff_audit' ? auditLoading : sessionsLoading) ? 'animate-spin' : ''
              }`}
            />
            <span>Refresh</span>
          </button>
        }
      />

      <AdminTabs label="Security views" value={view} onChange={setView} tabs={AUDIT_VIEW_TABS} />

      {view === 'staff_audit' ? (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 pr-1 font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.12em] text-(--color-text-tertiary)">
                <Filter className="h-3 w-3" />
                Action
              </span>
              {['', ...(auditData?.actions ?? [])].map((action) => {
                const selected = actionFilter === action;
                return (
                  <button
                    key={action || 'all'}
                    type="button"
                    onClick={() => {
                      setActionFilter(action);
                      setAuditPage(0);
                    }}
                    className={[
                      'h-7 cursor-pointer rounded-full px-2.5 font-mono-tabular text-[10.5px] font-semibold transition-colors',
                      selected
                        ? 'bg-(--color-system-blue) text-white'
                        : 'voicey-glass-pill text-(--color-text-secondary) hover:text-(--color-text)',
                    ].join(' ')}
                  >
                    {action ? actionLabel(action) : 'All actions'}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleAuditSearch} className="flex items-center gap-2">
              <div className="relative flex-1 lg:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--color-text-tertiary)" />
                <input
                  type="text"
                  value={auditQueryInput}
                  onChange={(e) => setAuditQueryInput(e.target.value)}
                  placeholder="Search actor, target, or details…"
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

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            {/* Master list */}
            <AdminPanel
              title={`Audit events (${auditData?.total ?? 0})`}
              description="Newest first. Select an event to inspect its full payload."
              icon={ScrollText}
              className="xl:col-span-5"
            >
              {auditLoading && !auditData ? (
                <div className="flex items-center justify-center gap-2 py-10 text-xs text-(--color-text-secondary)">
                  <Loader2 className="h-4 w-4 animate-spin text-(--color-system-blue)" />
                  <span>Loading audit events…</span>
                </div>
              ) : !auditData || auditData.logs.length === 0 ? (
                <AdminEmpty
                  icon={ShieldCheck}
                  title="No audit events match"
                  hint="Clear the action filter or search term."
                />
              ) : (
                <>
                  <div className="space-y-1.5">
                    {auditData.logs.map((log) => {
                      const selected = log.id === selectedLogId;
                      return (
                        <button
                          key={log.id}
                          type="button"
                          onClick={() => {
                            setSelectedLogId(log.id);
                            if (window.matchMedia('(max-width: 1279px)').matches) {
                              setLogSheetOpen(true);
                            }
                          }}
                          className={[
                            'voicey-focus-ring w-full cursor-pointer rounded-xl border p-3 text-left transition-all',
                            selected
                              ? 'voicey-glass-featured border-(--color-system-blue)/45'
                              : 'border-transparent bg-(--color-card-2)/50 hover:border-(--color-border)',
                          ].join(' ')}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="voicey-glass-pill rounded-full px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-(--color-system-blue)">
                              {log.action}
                            </span>
                            <span className="shrink-0 font-mono-tabular text-[10px] text-(--color-text-tertiary)">
                              {formatAdminDate(log.created_at)}
                            </span>
                          </div>
                          <div className="mt-1.5 truncate text-xs font-medium text-(--color-text)">
                            {log.actor_email}
                          </div>
                          <div className="mt-0.5 truncate font-mono-tabular text-[10px] text-(--color-text-secondary)">
                            {log.target_user_id ? `Target ${log.target_user_id}` : 'Platform-wide'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <AdminPagination
                    page={auditPage}
                    pageSize={PAGE_SIZE}
                    total={auditData.total}
                    onPage={setAuditPage}
                  />
                </>
              )}
            </AdminPanel>

            {/* Detail inspector (desktop) */}
            <AdminPanel
              title="Event inspector"
              description="Raw immutable record stored in admin_audit_logs."
              icon={ShieldCheck}
              className="hidden xl:block xl:col-span-7"
            >
              {!selectedLog ? (
                <AdminEmpty
                  icon={ScrollText}
                  title="Select an event"
                  hint="Pick an audit event from the list to inspect its actor, target, and JSON details."
                />
              ) : (
                renderLogInspector(selectedLog)
              )}
            </AdminPanel>
          </div>

          <AdminSheet
            open={logSheetOpen}
            onClose={() => setLogSheetOpen(false)}
            title={selectedLog ? actionLabel(selectedLog.action) : 'Audit event'}
            subtitle={selectedLog ? formatAdminDate(selectedLog.created_at) : undefined}
            icon={ShieldCheck}
          >
            {selectedLog ? (
              renderLogInspector(selectedLog)
            ) : (
              <AdminEmpty icon={ScrollText} title="No event selected" />
            )}
          </AdminSheet>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="radiogroup"
              aria-label="Session state filter"
              className="voicey-glass-pill inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full p-1"
            >
              {(
                [
                  ['', 'All'],
                  ['active', 'Active'],
                  ['revoked', 'Revoked'],
                  ['expired', 'Expired'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={label}
                  type="button"
                  role="radio"
                  aria-checked={sessionStateFilter === value}
                  onClick={() => {
                    setSessionStateFilter(value);
                    setSessionsPage(0);
                  }}
                  className={[
                    'h-7 shrink-0 rounded-full px-3 text-[11px] font-semibold transition-colors cursor-pointer',
                    sessionStateFilter === value
                      ? 'voicey-segment-active text-(--color-text)'
                      : 'text-(--color-text-secondary) hover:text-(--color-text)',
                  ].join(' ')}
                >
                  {label}
                </button>
              ))}
            </div>

            {sessionsData && (
              <span className="voicey-glass-pill rounded-full px-3 py-1 font-mono-tabular text-[11px] text-(--color-text-secondary)">
                {sessionsData.active_count.toLocaleString()} active session
                {sessionsData.active_count === 1 ? '' : 's'}
              </span>
            )}
          </div>

          <AdminPanel
            title={`Login sessions (${sessionsData?.total ?? 0})`}
            description="Issued refresh sessions with surface, device user agent, expiry, and revocation state."
            icon={History}
          >
            {sessionsLoading && !sessionsData ? (
              <div className="flex items-center justify-center gap-2 py-12 text-xs text-(--color-text-secondary)">
                <Loader2 className="h-4 w-4 animate-spin text-(--color-system-blue)" />
                <span>Loading sessions…</span>
              </div>
            ) : !sessionsData || sessionsData.sessions.length === 0 ? (
              <AdminEmpty icon={History} title="No sessions match this filter" />
            ) : (
              <>
                <div className="hidden overflow-x-auto sm:block">
                  <table className="w-full min-w-[760px] border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-(--color-border)/60">
                        <th className={adminTh}>Account</th>
                        <th className={adminTh}>Surface</th>
                        <th className={adminTh}>Device</th>
                        <th className={adminTh}>Created</th>
                        <th className={adminTh}>Expires</th>
                        <th className={`${adminTh} text-right`}>State</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sessionsData.sessions.map((session) => {
                        const state = sessionState(session);
                        return (
                          <tr key={session.id} className="border-b border-(--color-border)/35 last:border-0">
                            <td className="px-3 py-3">
                              <div className="max-w-[220px] truncate font-medium text-(--color-text)">
                                {session.user_email || 'Deleted user'}
                              </div>
                              <div className="max-w-[220px] truncate font-mono-tabular text-[10px] text-(--color-text-tertiary)">
                                {session.user_id}
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <span className="voicey-glass-pill rounded-full px-2 py-0.5 font-mono-tabular text-[10px] font-semibold uppercase text-(--color-text-secondary)">
                                {session.surface}
                              </span>
                            </td>
                            <td className="px-3 py-3">
                              <div
                                className="max-w-[240px] truncate text-(--color-text-secondary)"
                                title={session.user_agent || undefined}
                              >
                                {session.user_agent || 'Unknown device'}
                              </div>
                            </td>
                            <td className="px-3 py-3 font-mono-tabular text-[11px] text-(--color-text-secondary)">
                              {formatAdminDate(session.created_at)}
                            </td>
                            <td className="px-3 py-3 font-mono-tabular text-[11px] text-(--color-text-secondary)">
                              {formatAdminDate(session.expires_at)}
                            </td>
                            <td className="px-3 py-3 text-right">
                              <span
                                className={[
                                  'inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize',
                                  state === 'active'
                                    ? 'bg-(--color-success-soft) text-(--color-success)'
                                    : state === 'revoked'
                                      ? 'bg-(--color-danger-soft) text-(--color-danger)'
                                      : 'bg-(--color-surface-muted) text-(--color-text-tertiary)',
                                ].join(' ')}
                              >
                                {state}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="space-y-2 sm:hidden">
                  {sessionsData.sessions.map((session) => {
                    const state = sessionState(session);
                    return (
                      <article key={session.id} className={`${adminInner} space-y-2 p-3.5 text-xs`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-(--color-text)">
                              {session.user_email || 'Deleted user'}
                            </div>
                            <div className="truncate font-mono-tabular text-[10px] text-(--color-text-tertiary)">
                              {session.user_id}
                            </div>
                          </div>
                          <span
                            className={[
                              'inline-block shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize',
                              state === 'active'
                                ? 'bg-(--color-success-soft) text-(--color-success)'
                                : state === 'revoked'
                                  ? 'bg-(--color-danger-soft) text-(--color-danger)'
                                  : 'bg-(--color-surface-muted) text-(--color-text-tertiary)',
                            ].join(' ')}
                          >
                            {state}
                          </span>
                        </div>
                        <div
                          className="truncate text-[11px] text-(--color-text-secondary)"
                          title={session.user_agent || undefined}
                        >
                          {session.user_agent || 'Unknown device'}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-(--color-border)/50 pt-2 font-mono-tabular text-[10px] text-(--color-text-tertiary)">
                          <span className="voicey-glass-pill rounded-full px-2 py-0.5 font-semibold uppercase text-(--color-text-secondary)">
                            {session.surface}
                          </span>
                          <span>
                            {formatAdminDate(session.created_at)} → {formatAdminDate(session.expires_at)}
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>

                <AdminPagination
                  page={sessionsPage}
                  pageSize={PAGE_SIZE}
                  total={sessionsData.total}
                  onPage={setSessionsPage}
                />
              </>
            )}
          </AdminPanel>
        </div>
      )}
    </div>
  );
};
