import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Flag,
  Layers,
  Receipt,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import type { AdminOverviewResponse, PaymentGatewayId, SupportedCurrency, TtsMode } from '../../../../../shared';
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
  AdminStatCard,
  adminInner,
} from './AdminKit';

export type AdminSectionId =
  | 'overview'
  | 'analytics'
  | 'users'
  | 'payments'
  | 'abuse'
  | 'promos'
  | 'audit'
  | 'settings';

interface AdminOverviewTabProps {
  overview: AdminOverviewResponse;
  onNavigate: (section: AdminSectionId) => void;
}

const MODE_LABELS: Record<TtsMode, string> = {
  voice_clone: 'Voice Clone',
  custom_voice: 'Preset Voices',
  voice_design: 'Voice Design',
};

const GATEWAY_BAR_COLORS: Record<PaymentGatewayId, string> = {
  squad: 'bg-(--color-system-blue)',
  bachs: 'bg-(--color-success)',
  nexapay: 'bg-(--color-warning)',
};

const CURRENCY_ORDER: readonly SupportedCurrency[] = ['NGN', 'USD'];

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({ overview, onNavigate }) => {
  const failedRate = overview.synthesis.failed_rate_pct;
  const failTone = failedRate >= 15 ? 'danger' : failedRate >= 5 ? 'amber' : 'mint';
  const openReports = overview.moderation.open_abuse_reports;

  const gatewayRowsByCurrency = CURRENCY_ORDER.map((currency) => {
    const rows = overview.revenue.by_gateway_currency
      .filter((item) => item.currency === currency)
      .sort((a, b) => b.total_amount_minor - a.total_amount_minor);
    const total = rows.reduce((sum, item) => sum + item.total_amount_minor, 0);
    return { currency, rows, total };
  }).filter((group) => group.rows.length > 0);

  const funnel = overview.funnel;
  const funnelSteps = funnel
    ? [
        { label: 'Signed up accounts', count: funnel.signed_up_users },
        { label: 'Verified email', count: funnel.verified_users },
        { label: 'Cloned at least 1 voice', count: funnel.cloned_voice_users },
        { label: 'Completed at least 1 speech', count: funnel.synthesized_users },
        { label: 'Completed a top-up', count: funnel.paid_users },
      ]
    : [];
  const funnelBase = Math.max(1, funnel?.signed_up_users ?? 0);
  const paidConversion =
    funnel && funnel.signed_up_users > 0
      ? Math.round((funnel.paid_users / funnel.signed_up_users) * 1000) / 10
      : 0;

  const totalModeRuns = (funnel?.by_mode ?? []).reduce((sum, item) => sum + item.total_jobs, 0);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Platform view"
        title="Overview"
        description="Live snapshot of accounts, synthesis volume, revenue, and moderation across the Voicey cloud."
        actions={
          <>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="voicey-glass-pill voicey-pressable voicey-focus-ring h-9 rounded-full px-3.5 text-xs font-semibold text-(--color-text) inline-flex items-center gap-1.5 cursor-pointer"
            >
              <TrendingUp className="h-3.5 w-3.5 text-(--color-system-blue)" />
              <span>Open analytics</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('users')}
              className="voicey-btn-accent voicey-pressable voicey-focus-ring h-9 rounded-full px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Users className="h-3.5 w-3.5" />
              <span>Manage users</span>
            </button>
          </>
        }
      />

      {/* KPI Grid */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          label="Total accounts"
          value={overview.users.total.toLocaleString()}
          icon={Users}
          tone="blue"
          hint={`${overview.users.verified.toLocaleString()} verified · ${overview.users.suspended.toLocaleString()} suspended · ${overview.users.admins.toLocaleString()} admin`}
          footer={
            <button
              type="button"
              onClick={() => onNavigate('users')}
              className="text-[11px] font-medium text-(--color-system-blue) hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              Manage accounts <ArrowRight className="h-3 w-3" />
            </button>
          }
        />

        <AdminStatCard
          label="Characters synthesized"
          value={overview.synthesis.total_chars_generated.toLocaleString()}
          icon={Activity}
          tone="blue"
          hint={`${overview.synthesis.completed_jobs.toLocaleString()} completed of ${overview.synthesis.total_jobs.toLocaleString()} total jobs`}
        />

        <AdminStatCard
          label="Failed job rate"
          value={`${failedRate.toFixed(1)}%`}
          icon={AlertTriangle}
          tone={failTone}
          hint={`${overview.synthesis.failed_jobs.toLocaleString()} failed run${overview.synthesis.failed_jobs === 1 ? '' : 's'} recorded`}
        />

        <AdminStatCard
          label="Open abuse reports"
          value={openReports}
          icon={Flag}
          tone={openReports > 0 ? 'amber' : 'mint'}
          hint={openReports === 0 ? 'Moderation queue clear' : 'Awaiting admin review'}
          footer={
            <button
              type="button"
              onClick={() => onNavigate('abuse')}
              className="text-[11px] font-medium text-(--color-system-blue) hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              Inspect queue <ArrowRight className="h-3 w-3" />
            </button>
          }
        />
      </section>

      {/* Revenue Distribution */}
      <AdminPanel
        title="Revenue distribution"
        description="Verified checkouts split by gateway. NGN and USD are tracked separately and never summed."
        icon={Wallet}
        actions={
          <span className="voicey-glass-pill rounded-full px-3 py-1 font-mono-tabular text-[11px] font-medium text-(--color-text-secondary)">
            {overview.revenue.succeeded_count} succeeded checkout
            {overview.revenue.succeeded_count === 1 ? '' : 's'}
          </span>
        }
      >
        {gatewayRowsByCurrency.length === 0 ? (
          <AdminEmpty
            icon={Receipt}
            title="No completed checkouts yet"
            hint="Revenue will appear here as soon as a payment gateway confirms a top-up in this environment."
          />
        ) : (
          <div className="space-y-5">
            {gatewayRowsByCurrency.map((group) => (
              <div key={group.currency} className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.14em] text-(--color-text-tertiary)">
                    {group.currency} revenue
                  </span>
                  <span className="font-mono-tabular text-sm font-bold text-(--color-text)">
                    {formatAdminMoney(group.total, group.currency)}
                  </span>
                </div>
                <div
                  className="flex h-2.5 w-full overflow-hidden rounded-full bg-(--seg-track-bg)"
                  role="img"
                  aria-label={`${group.currency} revenue split by gateway`}
                >
                  {group.rows.map((item) => {
                    const share = group.total > 0 ? (item.total_amount_minor / group.total) * 100 : 0;
                    return (
                      <div
                        key={`${item.gateway}-${item.currency}`}
                        className={`h-full transition-all duration-500 ${GATEWAY_BAR_COLORS[item.gateway]}`}
                        style={{ width: `${Math.max(share, 2)}%` }}
                        title={`${formatGatewayName(item.gateway)} · ${share.toFixed(1)}%`}
                      />
                    );
                  })}
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                  {group.rows.map((item) => {
                    const share = group.total > 0 ? (item.total_amount_minor / group.total) * 100 : 0;
                    return (
                      <div
                        key={`${item.gateway}-${item.currency}`}
                        className={`${adminInner} flex items-center justify-between gap-3 p-3.5`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`h-2.5 w-2.5 shrink-0 rounded-full ${GATEWAY_BAR_COLORS[item.gateway]}`}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-(--color-text)">
                              {formatGatewayName(item.gateway)}
                            </div>
                            <div className="mt-0.5 font-mono-tabular text-[11px] text-(--color-text-secondary)">
                              {item.transaction_count} order{item.transaction_count === 1 ? '' : 's'} ·{' '}
                              {share.toFixed(1)}%
                            </div>
                          </div>
                        </div>
                        <div className="shrink-0 font-mono-tabular text-sm font-semibold text-(--color-text)">
                          {formatAdminMoney(item.total_amount_minor, item.currency)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </AdminPanel>

      {/* Funnel & Engine Telemetry */}
      {funnel && (
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <AdminPanel
            title="User conversion funnel"
            description="How accounts progress from signup to their first paid top-up."
            icon={TrendingUp}
            className="xl:col-span-7"
            actions={
              <span className="voicey-glass-pill rounded-full px-3 py-1 font-mono-tabular text-[11px] text-(--color-text-secondary)">
                {paidConversion}% paid conversion
              </span>
            }
          >
            <div className="space-y-3">
              {funnelSteps.map((step) => {
                const pct = Math.min(100, Math.round((step.count / funnelBase) * 100));
                return (
                  <div key={step.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-(--color-text-secondary)">{step.label}</span>
                      <span className="font-mono-tabular font-medium text-(--color-text)">
                        {step.count.toLocaleString()}{' '}
                        <span className="text-(--color-text-tertiary)">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-(--seg-track-bg)">
                      <div
                        className="h-full rounded-full bg-(--color-system-blue) transition-all duration-300"
                        style={{ width: `${step.count > 0 ? Math.max(4, pct) : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </AdminPanel>

          <AdminPanel
            title="Engine & latency split"
            description="Synthesis volume by mode with completion health."
            icon={Layers}
            className="xl:col-span-5"
            actions={
              <span className="voicey-glass-pill rounded-full px-3 py-1 font-mono-tabular text-[11px] text-(--color-text-secondary)">
                Avg {funnel.avg_job_latency_sec !== null ? `${funnel.avg_job_latency_sec.toFixed(1)}s` : '—'}
              </span>
            }
          >
            {funnel.by_mode.length === 0 ? (
              <AdminEmpty
                icon={Layers}
                title="No synthesis runs yet"
                hint="Mode performance appears after the first cloud generation completes."
              />
            ) : (
              <div className="space-y-2.5">
                {funnel.by_mode.map((item) => {
                  const share = totalModeRuns > 0 ? (item.total_jobs / totalModeRuns) * 100 : 0;
                  const okRate =
                    item.total_jobs > 0 ? (item.completed_jobs / item.total_jobs) * 100 : 0;
                  return (
                    <div key={item.mode} className={`${adminInner} space-y-2 p-3.5`}>
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold text-(--color-text)">
                            {MODE_LABELS[item.mode] || item.mode}
                          </div>
                          <div className="mt-0.5 font-mono-tabular text-[11px] text-(--color-text-secondary)">
                            {item.completed_jobs} ok · {item.failed_jobs} failed
                          </div>
                        </div>
                        <span className="voicey-glass-pill shrink-0 rounded-full px-2.5 py-1 font-mono-tabular text-[11px] font-semibold text-(--color-text)">
                          {item.total_jobs.toLocaleString()} runs
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-(--seg-track-bg)">
                        <div
                          className="h-full rounded-full bg-(--color-system-blue)"
                          style={{ width: `${Math.max(4, share)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between font-mono-tabular text-[10px] text-(--color-text-tertiary)">
                        <span>{share.toFixed(1)}% of runs</span>
                        <span className="inline-flex items-center gap-1 text-(--color-success)">
                          <CheckCircle2 className="h-3 w-3" />
                          {okRate.toFixed(0)}% success
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </AdminPanel>
        </section>
      )}

      {/* Recent Activity */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <AdminPanel
          title="Recent checkouts"
          description="Latest top-up attempts across all gateways."
          icon={Receipt}
          actions={
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="text-[11px] font-medium text-(--color-system-blue) hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              All payments <ArrowRight className="h-3 w-3" />
            </button>
          }
        >
          {overview.recent_payments.length === 0 ? (
            <AdminEmpty icon={Receipt} title="No payment records yet" />
          ) : (
            <div className="divide-y divide-(--color-border)/45">
              {overview.recent_payments.map((payment) => (
                <div key={payment.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-(--color-text)">
                      {payment.user_email || 'Unknown user'}
                    </div>
                    <div className="truncate text-[11px] text-(--color-text-secondary)">
                      {payment.package_name} · {formatGatewayName(payment.gateway)} ·{' '}
                      {formatAdminDate(payment.created_at)}
                    </div>
                  </div>
                  <div className="shrink-0 space-y-1 text-right">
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
              ))}
            </div>
          )}
        </AdminPanel>

        <AdminPanel
          title="Recent admin activity"
          description="Latest staff actions recorded in the immutable audit log."
          icon={ShieldCheck}
          actions={
            <button
              type="button"
              onClick={() => onNavigate('audit')}
              className="text-[11px] font-medium text-(--color-system-blue) hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              Open audit <ArrowRight className="h-3 w-3" />
            </button>
          }
        >
          {overview.recent_audit_logs.length === 0 ? (
            <AdminEmpty icon={ShieldCheck} title="No admin actions logged yet" />
          ) : (
            <div className="divide-y divide-(--color-border)/45">
              {overview.recent_audit_logs.map((entry) => (
                <div key={entry.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="voicey-glass-pill rounded-full px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-(--color-system-blue)">
                        {entry.action}
                      </span>
                      <span className="truncate font-medium text-(--color-text)">
                        {entry.actor_email}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-(--color-text-secondary)">
                      {entry.target_user_id ? `Target: ${entry.target_user_id}` : 'Platform setting'}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono-tabular text-[11px] text-(--color-text-tertiary)">
                    {formatAdminDate(entry.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </AdminPanel>
      </section>
    </div>
  );
};
