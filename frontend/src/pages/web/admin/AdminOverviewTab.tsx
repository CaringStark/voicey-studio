import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Flag,
  Layers,
  Receipt,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import type { AdminOverviewResponse, TtsMode } from '../../../../../shared';
import {
  formatAdminDate,
  formatAdminMoney,
  formatGatewayName,
  getPaymentBadgeClass,
} from './adminFormat';

interface AdminOverviewTabProps {
  overview: AdminOverviewResponse;
  onOpenUsers: () => void;
  onOpenAbuseQueue: () => void;
}

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({
  overview,
  onOpenUsers,
  onOpenAbuseQueue,
}) => {
  const failColorClass =
    overview.synthesis.failed_rate_pct >= 15
      ? 'text-(--color-danger)'
      : overview.synthesis.failed_rate_pct >= 5
        ? 'text-(--color-warning)'
        : 'text-(--color-success)';

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="voicey-glass-card rounded-[20px] p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-(--color-text-secondary)">
            <span>Total Accounts</span>
            <Users className="w-4 h-4 text-(--color-system-blue)" />
          </div>
          <div className="text-2xl font-semibold font-mono-tabular text-(--color-text)">
            {overview.users.total.toLocaleString()}
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-(--color-text-secondary)">
            <span>
              {overview.users.verified} verified · {overview.users.suspended} suspended
            </span>
            <button
              type="button"
              onClick={onOpenUsers}
              className="text-(--color-system-blue) font-medium hover:underline inline-flex items-center gap-0.5 cursor-pointer shrink-0"
            >
              Manage <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="voicey-glass-card rounded-[20px] p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-(--color-text-secondary)">
            <span>Characters Synthesized</span>
            <Activity className="w-4 h-4 text-(--color-system-blue)" />
          </div>
          <div className="text-2xl font-semibold font-mono-tabular text-(--color-text)">
            {overview.synthesis.total_chars_generated.toLocaleString()}
          </div>
          <div className="text-[11px] text-(--color-text-secondary)">
            {overview.synthesis.completed_jobs.toLocaleString()} completed of{' '}
            {overview.synthesis.total_jobs.toLocaleString()} total jobs
          </div>
        </div>

        <div className="voicey-glass-card rounded-[20px] p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-(--color-text-secondary)">
            <span>Failed Job Rate</span>
            <AlertTriangle className={`w-4 h-4 ${failColorClass}`} />
          </div>
          <div className={`text-2xl font-semibold font-mono-tabular ${failColorClass}`}>
            {overview.synthesis.failed_rate_pct.toFixed(1)}%
          </div>
          <div className="text-[11px] text-(--color-text-secondary)">
            {overview.synthesis.failed_jobs.toLocaleString()} failed run
            {overview.synthesis.failed_jobs === 1 ? '' : 's'} recorded
          </div>
        </div>

        <div className="voicey-glass-card rounded-[20px] p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-(--color-text-secondary)">
            <span>Open Abuse Reports</span>
            <Flag
              className={`w-4 h-4 ${
                overview.moderation.open_abuse_reports > 0
                  ? 'text-(--color-warning)'
                  : 'text-(--color-success)'
              }`}
            />
          </div>
          <div className="text-2xl font-semibold font-mono-tabular text-(--color-text)">
            {overview.moderation.open_abuse_reports}
          </div>
          <div className="flex items-center justify-between text-[11px] text-(--color-text-secondary)">
            <span>
              {overview.moderation.open_abuse_reports === 0
                ? 'Moderation queue clear'
                : 'Awaiting admin review'}
            </span>
            <button
              type="button"
              onClick={onOpenAbuseQueue}
              className="text-(--color-system-blue) font-medium hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              Inspect <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </section>

      {/* Revenue by Gateway & Currency */}
      <section className="voicey-glass-card rounded-[22px] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-(--color-system-blue)" />
            <h3 className="text-sm font-semibold text-(--color-text)">
              Verified Revenue by Gateway &amp; Currency
            </h3>
          </div>
          <span className="voicey-glass-pill rounded-full px-3 py-1 text-[11px] font-medium text-(--color-text-secondary) font-mono-tabular">
            {overview.revenue.succeeded_count} succeeded checkout
            {overview.revenue.succeeded_count === 1 ? '' : 's'}
          </span>
        </div>

        {overview.revenue.by_gateway_currency.length === 0 ? (
          <div className="voicey-glass-inner rounded-2xl px-4 py-6 text-center text-xs text-(--color-text-secondary)">
            No completed checkouts recorded yet in this environment.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {overview.revenue.by_gateway_currency.map((item) => (
              <div
                key={`${item.gateway}-${item.currency}`}
                className="voicey-glass-inner rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-(--color-text)">
                    {formatGatewayName(item.gateway)}
                  </div>
                  <div className="text-[11px] text-(--color-text-secondary) mt-0.5">
                    {item.currency} · {item.transaction_count} order
                    {item.transaction_count === 1 ? '' : 's'}
                  </div>
                </div>
                <div className="text-base font-semibold font-mono-tabular text-(--color-text) shrink-0">
                  {formatAdminMoney(item.total_amount_minor, item.currency)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Conversion Funnel & Studio Engine Telemetry */}
      {overview.funnel && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 voicey-glass-card rounded-[22px] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-(--color-system-blue)" />
                <h3 className="text-sm font-semibold text-(--color-text)">
                  User Conversion Funnel
                </h3>
              </div>
              <span className="voicey-glass-pill rounded-full px-3 py-1 text-[11px] font-mono-tabular text-(--color-text-secondary)">
                {overview.funnel.signed_up_users > 0
                  ? `${Math.round((overview.funnel.paid_users / overview.funnel.signed_up_users) * 1000) / 10}% paid conversion`
                  : '0% paid conversion'}
              </span>
            </div>

            <div className="space-y-3">
              {(
                [
                  { label: 'Signed Up Accounts', count: overview.funnel.signed_up_users },
                  { label: 'Verified Email', count: overview.funnel.verified_users },
                  { label: 'Cloned >= 1 Voice', count: overview.funnel.cloned_voice_users },
                  { label: 'Completed >= 1 Speech', count: overview.funnel.synthesized_users },
                  { label: 'Completed Top-Up', count: overview.funnel.paid_users },
                ] as const
              ).map((step) => {
                const base = Math.max(1, overview.funnel!.signed_up_users);
                const pct = Math.min(100, Math.round((step.count / base) * 100));
                return (
                  <div key={step.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-(--color-text-secondary)">{step.label}</span>
                      <span className="font-mono-tabular text-(--color-text) font-medium">
                        {step.count.toLocaleString()}{' '}
                        <span className="text-(--color-text-tertiary)">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-(--color-surface-muted) overflow-hidden">
                      <div
                        className="h-full rounded-full bg-(--color-system-blue) transition-all duration-300"
                        style={{ width: `${step.count > 0 ? Math.max(4, pct) : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 voicey-glass-card rounded-[22px] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-(--color-system-blue)" />
                <h3 className="text-sm font-semibold text-(--color-text)">
                  Engine &amp; Latency Split
                </h3>
              </div>
              <span className="voicey-glass-pill rounded-full px-3 py-1 text-[11px] font-mono-tabular text-(--color-text-secondary)">
                Avg{' '}
                {overview.funnel.avg_job_latency_sec !== null
                  ? `${overview.funnel.avg_job_latency_sec.toFixed(1)}s`
                  : '—'}
              </span>
            </div>

            {overview.funnel.by_mode.length === 0 ? (
              <div className="voicey-glass-inner rounded-2xl px-4 py-8 text-center text-xs text-(--color-text-secondary)">
                No synthesis runs recorded yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {overview.funnel.by_mode.map((item) => {
                  const modeName: Record<TtsMode, string> = {
                    voice_clone: 'Voice Clone',
                    custom_voice: 'Preset Voices',
                    voice_design: 'Voice Design',
                  };
                  return (
                    <div
                      key={item.mode}
                      className="voicey-glass-inner rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-(--color-text)">
                          {modeName[item.mode] || item.mode}
                        </div>
                        <div className="text-[11px] text-(--color-text-secondary) font-mono-tabular mt-0.5">
                          {item.completed_jobs} ok · {item.failed_jobs} failed
                        </div>
                      </div>
                      <span className="voicey-glass-pill rounded-full px-3 py-1 font-mono-tabular font-semibold text-(--color-text) shrink-0">
                        {item.total_jobs.toLocaleString()} runs
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Recent Checkouts & Audit Feed */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="voicey-glass-card rounded-[22px] p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-(--color-system-blue)" />
            <h3 className="text-sm font-semibold text-(--color-text)">Recent Checkouts</h3>
          </div>

          {overview.recent_payments.length === 0 ? (
            <div className="voicey-glass-inner rounded-[14px] px-4 py-6 text-center text-xs text-(--color-text-secondary)">
              No payment records yet.
            </div>
          ) : (
            <div className="divide-y divide-(--color-border)/45">
              {overview.recent_payments.map((payment) => (
                <div
                  key={payment.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-(--color-text) truncate">
                      {payment.user_email || 'Unknown user'}
                    </div>
                    <div className="text-[11px] text-(--color-text-secondary) truncate">
                      {payment.package_name} · {formatGatewayName(payment.gateway)} ·{' '}
                      {formatAdminDate(payment.created_at)}
                    </div>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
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
        </div>

        <div className="voicey-glass-card rounded-[22px] p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-(--color-system-blue)" />
            <h3 className="text-sm font-semibold text-(--color-text)">Recent Admin Audit Activity</h3>
          </div>

          {overview.recent_audit_logs.length === 0 ? (
            <div className="voicey-glass-inner rounded-[14px] px-4 py-6 text-center text-xs text-(--color-text-secondary)">
              No admin actions logged yet.
            </div>
          ) : (
            <div className="divide-y divide-(--color-border)/45">
              {overview.recent_audit_logs.map((entry) => (
                <div
                  key={entry.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="voicey-glass-pill rounded-full px-2 py-0.5 text-[10px] font-mono-tabular font-semibold text-(--color-system-blue)">
                        {entry.action}
                      </span>
                      <span className="text-(--color-text) font-medium truncate">
                        {entry.actor_email}
                      </span>
                    </div>
                    <div className="text-[11px] text-(--color-text-secondary) mt-0.5 truncate">
                      {entry.target_user_id ? `Target: ${entry.target_user_id}` : 'Platform setting'}
                    </div>
                  </div>
                  <span className="text-[11px] text-(--color-text-tertiary) font-mono-tabular shrink-0">
                    {formatAdminDate(entry.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
