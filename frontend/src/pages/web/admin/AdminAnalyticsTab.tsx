import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Coins,
  Cpu,
  CreditCard,
  Gauge,
  Layers,
  RefreshCw,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import {
  getPublicVoiceTier,
  type AdminAnalyticsResponse,
  type AdminDailyPoint,
  type PaymentGatewayId,
  type SupportedCurrency,
  type TtsMode,
} from '../../../../../shared';
import { apiService } from '../../../services/api';
import { useToastStore } from '../../../stores/useToastStore';
import { SegmentedPill } from '../../../components/web/SegmentedPill';
import { formatAdminMoney, formatGatewayName } from './adminFormat';
import {
  AdminEmpty,
  AdminPageHeader,
  AdminPanel,
  AdminStatCard,
  adminInner,
} from './AdminKit';

const RANGE_OPTIONS = [7, 14, 30] as const;
type RangeDays = (typeof RANGE_OPTIONS)[number];

const MODE_LABELS: Record<TtsMode, string> = {
  voice_clone: 'Voice Clone',
  custom_voice: 'Preset Voices',
  voice_design: 'Voice Design',
};

const GATEWAY_COLORS: Record<PaymentGatewayId, string> = {
  squad: 'bg-(--color-system-blue)',
  bachs: 'bg-(--color-success)',
  nexapay: 'bg-(--color-warning)',
};

function shortDay(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function deltaPct(current: number, previous: number): number | null {
  if (previous <= 0) return current > 0 ? null : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

const DeltaBadge: React.FC<{ current: number; previous: number; suffix?: string }> = ({
  current,
  previous,
  suffix = '',
}) => {
  const pct = deltaPct(current, previous);
  if (pct === null) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-(--color-primary-soft) px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-(--color-system-blue)">
        New
      </span>
    );
  }
  const up = pct >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={[
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-tabular text-[10px] font-semibold',
        pct === 0
          ? 'bg-(--seg-track-bg) text-(--color-text-secondary)'
          : up
            ? 'bg-(--color-success-soft) text-(--color-success)'
            : 'bg-(--color-danger-soft) text-(--color-danger)',
      ].join(' ')}
    >
      <Icon className="h-3 w-3" />
      {pct > 0 ? '+' : ''}
      {pct}%{suffix}
    </span>
  );
};

interface AreaChartProps {
  points: number[];
  labels: string[];
  formatValue: (value: number) => string;
  accent?: string;
}

const AreaChart: React.FC<AreaChartProps> = ({
  points,
  labels,
  formatValue,
  accent = 'var(--color-system-blue)',
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const W = 640;
  const H = 190;
  const padX = 12;
  const padTop = 14;
  const padBottom = 26;
  const max = Math.max(1, ...points);
  const stepX = points.length > 1 ? (W - padX * 2) / (points.length - 1) : 0;

  const coords = points.map((value, idx) => {
    const x = padX + idx * stepX;
    const y = padTop + (1 - value / max) * (H - padTop - padBottom);
    return { x, y, value };
  });

  const linePath = coords
    .map((point, idx) => `${idx === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${(padX + (points.length - 1) * stepX).toFixed(1)} ${
    H - padBottom
  } L ${padX} ${H - padBottom} Z`;

  const gradientId = `voicey-admin-area-${accent.replace(/[^a-z0-9]/gi, '')}`;
  const labelStep = Math.max(1, Math.ceil(points.length / 7));

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || points.length === 0) return;
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const idx = Math.min(points.length - 1, Math.round(ratio * (points.length - 1)));
    setHoverIdx(idx);
  };

  const active = hoverIdx !== null ? coords[hoverIdx] : null;

  return (
    <div
      ref={wrapRef}
      className="relative w-full select-none"
      onPointerMove={handleMove}
      onPointerLeave={() => setHoverIdx(null)}
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-44 w-full sm:h-52" role="img" aria-label="Daily trend">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity="0.28" />
            <stop offset="100%" stopColor={accent} stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75, 1].map((tick) => {
          const y = padTop + (1 - tick) * (H - padTop - padBottom);
          return (
            <line
              key={tick}
              x1={padX}
              x2={W - padX}
              y1={y}
              y2={y}
              stroke="var(--color-border)"
              strokeOpacity="0.45"
              strokeDasharray="3 5"
            />
          );
        })}

        <path d={areaPath} fill={`url(#${gradientId})`} />
        <path d={linePath} fill="none" stroke={accent} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />

        {coords.map((point, idx) => {
          if (idx % labelStep !== 0 && idx !== coords.length - 1) return null;
          return (
            <text
              key={idx}
              x={point.x}
              y={H - 6}
              textAnchor="middle"
              className="fill-(--color-text-tertiary)"
              style={{ fontSize: 10, fontFamily: 'ui-monospace, monospace' }}
            >
              {shortDay(labels[idx] ?? '')}
            </text>
          );
        })}

        {active && (
          <>
            <line
              x1={active.x}
              x2={active.x}
              y1={padTop}
              y2={H - padBottom}
              stroke="var(--color-system-blue)"
              strokeOpacity="0.4"
            />
            <circle cx={active.x} cy={active.y} r="4" fill={accent} stroke="var(--color-card)" strokeWidth="2" />
          </>
        )}
      </svg>

      {active && hoverIdx !== null && (
        <div
          className="voicey-glass-popover pointer-events-none absolute top-1 z-10 rounded-xl px-2.5 py-1.5 text-[11px]"
          style={{
            left: `${Math.min(82, Math.max(4, (active.x / W) * 100))}%`,
          }}
        >
          <div className="font-mono-tabular text-[10px] text-(--color-text-tertiary)">
            {shortDay(labels[hoverIdx] ?? '')}
          </div>
          <div className="font-mono-tabular font-semibold text-(--color-text)">
            {formatValue(active.value)}
          </div>
        </div>
      )}
    </div>
  );
};

const JobsBars: React.FC<{ series: AdminDailyPoint[] }> = ({ series }) => {
  const max = Math.max(1, ...series.map((point) => point.total_jobs));
  return (
    <div className="flex h-40 items-end gap-1 sm:h-48" role="img" aria-label="Daily synthesis jobs">
      {series.map((point) => {
        const totalH = (point.total_jobs / max) * 100;
        const okH = point.total_jobs > 0 ? (point.completed_jobs / point.total_jobs) * totalH : 0;
        return (
          <div
            key={point.date}
            className="group relative flex h-full flex-1 flex-col justify-end"
            title={`${shortDay(point.date)} · ${point.completed_jobs} completed, ${point.failed_jobs} failed`}
          >
            <div
              className="relative w-full overflow-hidden rounded-t-[4px] bg-(--color-danger)/35 transition-opacity group-hover:opacity-90"
              style={{ height: `${Math.max(point.total_jobs > 0 ? 3 : 0, totalH)}%` }}
            >
              <div
                className="absolute bottom-0 left-0 w-full bg-(--color-system-blue)"
                style={{ height: point.total_jobs > 0 ? `${(okH / totalH) * 100}%` : '0%' }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

interface AdminAnalyticsTabProps {
  onOpenUsers: () => void;
}

const RANGE_PILL_OPTIONS = RANGE_OPTIONS.map((option) => ({
  value: String(option) as `${(typeof RANGE_OPTIONS)[number]}`,
  label: `${option}d`,
}));

const CURRENCY_PILL_OPTIONS = [
  { value: 'NGN' as const, label: 'NGN' },
  { value: 'USD' as const, label: 'USD' },
];

export const AdminAnalyticsTab: React.FC<AdminAnalyticsTabProps> = ({ onOpenUsers }) => {
  const { showToast } = useToastStore();
  const reduceMotion = useReducedMotion();
  const [days, setDays] = useState<RangeDays>(30);
  const [data, setData] = useState<AdminAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [revenueCurrency, setRevenueCurrency] = useState<SupportedCurrency>('NGN');

  const load = async (selectedDays: RangeDays) => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiService.getAdminAnalytics(selectedDays);
      setData(res);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load analytics.';
      setLoadError(message);
      showToast({ type: 'error', title: 'Analytics unavailable', message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    void apiService
      .getAdminAnalytics(days)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setLoadError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : 'Unable to load analytics.';
        setLoadError(message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [days]);

  const summary = data?.summary;
  const revenuePoints = useMemo(() => {
    if (!data) return [];
    return data.series.map((point) =>
      revenueCurrency === 'NGN' ? point.revenue_ngn_minor : point.revenue_usd_minor
    );
  }, [data, revenueCurrency]);
  const revenueLabels = useMemo(() => (data ? data.series.map((point) => point.date) : []), [data]);
  const signupPoints = useMemo(() => (data ? data.series.map((point) => point.signups) : []), [data]);
  const charPoints = useMemo(
    () => (data ? data.series.map((point) => point.chars_generated) : []),
    [data]
  );

  const hasRevenue = (data?.revenue_by_gateway ?? []).length > 0;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Telemetry"
        title="Analytics"
        description="Daily revenue, signups, synthesis throughput, and payment conversion over the selected window, compared with the immediately preceding window."
        actions={
          <>
            <SegmentedPill
              ariaLabel="Analytics range"
              layoutId="admin-analytics-range-pill"
              value={String(days) as `${RangeDays}`}
              onChange={(next) => setDays(Number(next) as RangeDays)}
              options={RANGE_PILL_OPTIONS}
              className="font-mono-tabular"
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => void load(days)}
              className="voicey-glass-pill voicey-pressable voicey-focus-ring h-9 rounded-full px-3.5 text-xs font-semibold text-(--color-text) inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </>
        }
      />

      {loadError && (
        <div className="voicey-glass-card rounded-[18px] border border-(--color-danger)/40 bg-(--color-danger-soft) p-4 text-xs text-(--color-text)">
          <div className="font-semibold text-(--color-danger)">Analytics failed to load</div>
          <p className="mt-1">{loadError}</p>
        </div>
      )}

      {/* KPI Grid */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          label="Revenue (NGN)"
          value={summary ? formatAdminMoney(summary.revenue_ngn_minor, 'NGN') : '—'}
          icon={Wallet}
          tone="blue"
          loading={loading && !data}
          delta={
            summary ? (
              <DeltaBadge current={summary.revenue_ngn_minor} previous={summary.prev_revenue_ngn_minor} />
            ) : undefined
          }
          hint={summary ? `vs ${formatAdminMoney(summary.prev_revenue_ngn_minor, 'NGN')} prior` : undefined}
        />
        <AdminStatCard
          label="Revenue (USD)"
          value={summary ? formatAdminMoney(summary.revenue_usd_minor, 'USD') : '—'}
          icon={CreditCard}
          tone="mint"
          loading={loading && !data}
          delta={
            summary ? (
              <DeltaBadge current={summary.revenue_usd_minor} previous={summary.prev_revenue_usd_minor} />
            ) : undefined
          }
          hint={
            summary
              ? `${summary.succeeded_payments} payment${summary.succeeded_payments === 1 ? '' : 's'} · ${
                  summary.paying_users
                } payer${summary.paying_users === 1 ? '' : 's'}`
              : undefined
          }
        />
        <AdminStatCard
          label="Characters synthesized"
          value={summary ? summary.chars_generated.toLocaleString() : '—'}
          icon={Activity}
          tone="blue"
          loading={loading && !data}
          delta={
            summary ? (
              <DeltaBadge current={summary.chars_generated} previous={summary.prev_chars_generated} />
            ) : undefined
          }
          hint={
            summary
              ? `${summary.completed_jobs.toLocaleString()} completed · ${summary.failed_jobs.toLocaleString()} failed`
              : undefined
          }
        />
        <AdminStatCard
          label="New accounts"
          value={summary ? summary.new_users.toLocaleString() : '—'}
          icon={UserPlus}
          tone="violet"
          loading={loading && !data}
          delta={
            summary ? <DeltaBadge current={summary.new_users} previous={summary.prev_new_users} /> : undefined
          }
          hint={
            summary
              ? `${summary.verified_users.toLocaleString()} verified · ${summary.active_users.toLocaleString()} active creators`
              : undefined
          }
        />
      </section>

      {/* Revenue & Signups */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <AdminPanel
          title="Revenue velocity"
          description="Succeeded checkouts per day. NGN and USD never share an axis."
          icon={TrendingUp}
          className="xl:col-span-7"
          actions={
            <SegmentedPill
              ariaLabel="Revenue currency"
              layoutId="admin-analytics-currency-pill"
              value={revenueCurrency}
              onChange={setRevenueCurrency}
              options={CURRENCY_PILL_OPTIONS}
              className="font-mono-tabular"
            />
          }
        >
          {loading && !data ? (
            <div className="h-44 animate-pulse rounded-xl bg-(--seg-track-bg) sm:h-52" />
          ) : data ? (
            <>
              <AnimatePresence mode="wait" initial={false}>
                <m.div
                  key={`${data.range_start}-${data.range_end}-${revenueCurrency}`}
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: reduceMotion ? 0.01 : 0.2, ease: [0.23, 1, 0.32, 1] }}
                >
                  <AreaChart
                    points={revenuePoints}
                    labels={revenueLabels}
                    formatValue={(value) => formatAdminMoney(value, revenueCurrency)}
                  />
                </m.div>
              </AnimatePresence>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px] text-(--color-text-tertiary)">
                <span>{shortDay(data.range_start)}</span>
                <span>
                  Total {formatAdminMoney(
                    revenueCurrency === 'NGN' ? data.summary.revenue_ngn_minor : data.summary.revenue_usd_minor,
                    revenueCurrency
                  )}
                </span>
                <span>{shortDay(data.range_end)}</span>
              </div>
            </>
          ) : (
            <AdminEmpty icon={BarChart3} title="No analytics data" />
          )}
        </AdminPanel>

        <AdminPanel
          title="User growth & activity"
          description="Daily signups with distinct creators generating speech."
          icon={Users}
          className="xl:col-span-5"
        >
          {data ? (
            <>
              <AreaChart
                points={signupPoints}
                labels={revenueLabels}
                formatValue={(value) => `${value} signup${value === 1 ? '' : 's'}`}
                accent="var(--color-success)"
              />
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <div className={`${adminInner} p-3`}>
                  <div className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-(--color-text-tertiary)">
                    Active creators
                  </div>
                  <div className="mt-1 font-mono-tabular text-lg font-bold text-(--color-text)">
                    {data.summary.active_users.toLocaleString()}
                  </div>
                  <div className="mt-1">
                    <DeltaBadge current={data.summary.active_users} previous={data.summary.prev_active_users} />
                  </div>
                </div>
                <div className={`${adminInner} p-3`}>
                  <div className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-(--color-text-tertiary)">
                    Paying users
                  </div>
                  <div className="mt-1 font-mono-tabular text-lg font-bold text-(--color-text)">
                    {data.summary.paying_users.toLocaleString()}
                  </div>
                  <div className="mt-1">
                    <DeltaBadge current={data.summary.paying_users} previous={data.summary.prev_paying_users} />
                  </div>
                </div>
              </div>
            </>
          ) : (
            <AdminEmpty icon={Users} title="No growth data" />
          )}
        </AdminPanel>
      </section>

      {/* Jobs & Funnel */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <AdminPanel
          title="Synthesis throughput"
          description="Total daily jobs; the blue segment shows completed runs and red shows failed runs."
          icon={BarChart3}
          className="xl:col-span-7"
          actions={
            <div className="flex items-center gap-3 font-mono-tabular text-[10px] text-(--color-text-secondary)">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-(--color-system-blue)" /> Completed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-(--color-danger)/50" /> Failed
              </span>
            </div>
          }
        >
          {data ? (
            <>
              <JobsBars series={data.series} />
              <div className="mt-2 flex items-center justify-between font-mono-tabular text-[11px] text-(--color-text-tertiary)">
                <span>{shortDay(data.range_start)}</span>
                <span>{shortDay(data.range_end)}</span>
              </div>
            </>
          ) : (
            <AdminEmpty icon={BarChart3} title="No job data" />
          )}
        </AdminPanel>

        <AdminPanel
          title="Payment gateway conversion"
          description="Checkout attempts by terminal status in this window."
          icon={CreditCard}
          className="xl:col-span-5"
          actions={
            data ? (
              <span className="voicey-glass-pill rounded-full px-3 py-1 font-mono-tabular text-[11px] font-semibold text-(--color-system-blue)">
                {data.payment_funnel.conversion_pct}% success
              </span>
            ) : undefined
          }
        >
          {data ? (
            <div className="space-y-3">
              {(
                [
                  ['Succeeded', data.payment_funnel.succeeded, 'bg-(--color-success)'],
                  ['Pending', data.payment_funnel.pending, 'bg-(--color-warning)'],
                  ['Failed', data.payment_funnel.failed, 'bg-(--color-danger)'],
                  ['Expired', data.payment_funnel.expired, 'bg-(--color-text-tertiary)'],
                ] as const
              ).map(([label, count, color]) => {
                const base = Math.max(1, data.payment_funnel.started);
                const pct = Math.round((count / base) * 100);
                return (
                  <div key={label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-(--color-text-secondary)">{label}</span>
                      <span className="font-mono-tabular font-medium text-(--color-text)">
                        {count.toLocaleString()} <span className="text-(--color-text-tertiary)">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-(--seg-track-bg)">
                      <div
                        className={`h-full rounded-full ${color}`}
                        style={{ width: `${count > 0 ? Math.max(4, pct) : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
              <div className="pt-1 font-mono-tabular text-[11px] text-(--color-text-tertiary)">
                {data.payment_funnel.started.toLocaleString()} checkout attempt
                {data.payment_funnel.started === 1 ? '' : 's'}
              </div>
            </div>
          ) : (
            <AdminEmpty icon={CreditCard} title="No funnel data" />
          )}
        </AdminPanel>
      </section>

      {/* Generations by Model */}
      <AdminPanel
        title="Generations by model"
        description="Volume, success rate, credits charged, and latency per TTS model."
        icon={Cpu}
      >
        {data?.engine_performance && data.engine_performance.length > 0 ? (
          <>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[600px] border-collapse text-xs">
                <thead>
                  <tr className="border-b border-(--color-border)/60">
                    <th className="px-3 py-2.5 text-left font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.08em] text-(--color-text-tertiary)">
                      Model
                    </th>
                    <th className="px-3 py-2.5 text-left font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.08em] text-(--color-text-tertiary)">
                      Tier
                    </th>
                    <th className="px-3 py-2.5 text-right font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.08em] text-(--color-text-tertiary)">
                      Jobs
                    </th>
                    <th className="px-3 py-2.5 text-right font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.08em] text-(--color-text-tertiary)">
                      Success
                    </th>
                    <th className="px-3 py-2.5 text-right font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.08em] text-(--color-text-tertiary)">
                      Chars
                    </th>
                    <th className="px-3 py-2.5 text-right font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.08em] text-(--color-text-tertiary)">
                      Credits
                    </th>
                    <th className="px-3 py-2.5 text-right font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.08em] text-(--color-text-tertiary)">
                      Avg latency
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.engine_performance.map((row) => {
                    const okPct =
                      row.total_jobs > 0 ? Math.round((row.completed_jobs / row.total_jobs) * 100) : 0;
                    return (
                      <tr key={row.engine} className="border-b border-(--color-border)/35 last:border-0">
                        <td className="px-3 py-3 font-semibold text-(--color-text)">
                          {row.engine_name}
                        </td>
                        <td className="px-3 py-3">
                          <span className="rounded-full bg-(--color-primary-soft) px-2 py-0.5 text-[10px] font-semibold text-(--color-system-blue)">
                            {getPublicVoiceTier(row.engine)}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right font-mono-tabular text-(--color-text)">
                          {row.total_jobs.toLocaleString()}
                        </td>
                        <td
                          className={[
                            'px-3 py-3 text-right font-mono-tabular font-semibold',
                            okPct >= 95
                              ? 'text-(--color-success)'
                              : okPct >= 80
                                ? 'text-(--color-warning)'
                                : 'text-(--color-danger)',
                          ].join(' ')}
                        >
                          {okPct}%
                        </td>
                        <td className="px-3 py-3 text-right font-mono-tabular text-(--color-text-secondary)">
                          {row.chars_generated.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-right font-mono-tabular text-(--color-system-blue)">
                          {row.credits_charged.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-right font-mono-tabular text-(--color-text-secondary)">
                          {row.avg_latency_sec !== null ? `${row.avg_latency_sec.toFixed(1)}s` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="space-y-2 sm:hidden">
              {data.engine_performance.map((row) => {
                const okPct =
                  row.total_jobs > 0 ? Math.round((row.completed_jobs / row.total_jobs) * 100) : 0;
                return (
                  <div key={row.engine} className={`${adminInner} space-y-2 p-3.5 text-xs`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-(--color-text)">{row.engine_name}</span>
                      <span className="rounded-full bg-(--color-primary-soft) px-2 py-0.5 text-[10px] font-semibold text-(--color-system-blue)">
                        {getPublicVoiceTier(row.engine)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular text-[10px] text-(--color-text-secondary)">
                      <span>{row.total_jobs.toLocaleString()} jobs</span>
                      <span className={okPct >= 95 ? 'text-(--color-success)' : okPct >= 80 ? 'text-(--color-warning)' : 'text-(--color-danger)'}>
                        {okPct}% ok
                      </span>
                      <span>{row.chars_generated.toLocaleString()} chars</span>
                      <span>{row.credits_charged.toLocaleString()} cr</span>
                      <span>{row.avg_latency_sec !== null ? `${row.avg_latency_sec.toFixed(1)}s avg` : '—'}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <AdminEmpty icon={Cpu} title="No model telemetry yet" />
        )}
      </AdminPanel>

      {/* Mode Performance + Revenue by Gateway */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <AdminPanel
          title="Performance by mode"
          description="Volume, character throughput, and latency by synthesis mode."
          icon={Gauge}
          className="xl:col-span-7"
        >
          {data && data.mode_performance.length > 0 ? (
            <>
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[520px] border-collapse text-xs">
                <thead>
                  <tr className="border-b border-(--color-border)/60">
                    <th className="px-3 py-2.5 text-left font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.08em] text-(--color-text-tertiary)">
                      Mode
                    </th>
                    <th className="px-3 py-2.5 text-right font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.08em] text-(--color-text-tertiary)">
                      Runs
                    </th>
                    <th className="px-3 py-2.5 text-right font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.08em] text-(--color-text-tertiary)">
                      Success
                    </th>
                    <th className="px-3 py-2.5 text-right font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.08em] text-(--color-text-tertiary)">
                      Chars
                    </th>
                    <th className="px-3 py-2.5 text-right font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.08em] text-(--color-text-tertiary)">
                      Avg latency
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.mode_performance.map((row) => {
                    const okPct =
                      row.total_jobs > 0 ? Math.round((row.completed_jobs / row.total_jobs) * 100) : 0;
                    return (
                      <tr key={row.mode} className="border-b border-(--color-border)/35 last:border-0">
                        <td className="px-3 py-3 font-semibold text-(--color-text)">
                          {MODE_LABELS[row.mode] || row.mode}
                        </td>
                        <td className="px-3 py-3 text-right font-mono-tabular text-(--color-text)">
                          {row.total_jobs.toLocaleString()}
                        </td>
                        <td
                          className={[
                            'px-3 py-3 text-right font-mono-tabular font-semibold',
                            okPct >= 95
                              ? 'text-(--color-success)'
                              : okPct >= 80
                                ? 'text-(--color-warning)'
                                : 'text-(--color-danger)',
                          ].join(' ')}
                        >
                          {okPct}%
                        </td>
                        <td className="px-3 py-3 text-right font-mono-tabular text-(--color-text-secondary)">
                          {row.chars_generated.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-right font-mono-tabular text-(--color-text-secondary)">
                          {row.avg_latency_sec !== null ? `${row.avg_latency_sec.toFixed(1)}s` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="space-y-2 sm:hidden">
              {data.mode_performance.map((row) => {
                const okPct =
                  row.total_jobs > 0 ? Math.round((row.completed_jobs / row.total_jobs) * 100) : 0;
                return (
                  <div key={row.mode} className={`${adminInner} space-y-2 p-3.5 text-xs`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-(--color-text)">
                        {MODE_LABELS[row.mode] || row.mode}
                      </span>
                      <span
                        className={[
                          'font-mono-tabular font-semibold',
                          okPct >= 95
                            ? 'text-(--color-success)'
                            : okPct >= 80
                              ? 'text-(--color-warning)'
                              : 'text-(--color-danger)',
                        ].join(' ')}
                      >
                        {okPct}% success
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular text-[10px] text-(--color-text-secondary)">
                      <span>{row.total_jobs.toLocaleString()} runs</span>
                      <span>{row.chars_generated.toLocaleString()} chars</span>
                      <span>
                        {row.avg_latency_sec !== null ? `${row.avg_latency_sec.toFixed(1)}s avg` : '—'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            </>
          ) : (
            <AdminEmpty icon={Layers} title="No mode telemetry yet" />
          )}
        </AdminPanel>

        <AdminPanel
          title="Revenue by gateway & package"
          description="Verified checkout totals in this window."
          icon={Wallet}
          className="xl:col-span-5"
        >
          {hasRevenue ? (
            <div className="space-y-4">
              <div className="space-y-2">
                {data?.revenue_by_gateway.map((row) => (
                  <div
                    key={`${row.gateway}-${row.currency}`}
                    className={`${adminInner} flex items-center justify-between gap-3 p-3`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${GATEWAY_COLORS[row.gateway]}`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-(--color-text)">
                          {formatGatewayName(row.gateway)}
                        </div>
                        <div className="font-mono-tabular text-[10px] text-(--color-text-tertiary)">
                          {row.currency} · {row.transaction_count} order
                          {row.transaction_count === 1 ? '' : 's'}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono-tabular text-xs font-semibold text-(--color-text)">
                      {formatAdminMoney(row.total_amount_minor, row.currency)}
                    </span>
                  </div>
                ))}
              </div>

              {data && data.revenue_by_package.length > 0 && (
                <div className="space-y-1.5 border-t border-(--color-border)/50 pt-3">
                  <div className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.12em] text-(--color-text-tertiary)">
                    By credit pack
                  </div>
                  {data.revenue_by_package.slice(0, 5).map((row) => (
                    <div
                      key={`${row.package_id}-${row.currency}`}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <span className="truncate text-(--color-text-2)">
                        {row.package_name}{' '}
                        <span className="font-mono-tabular text-[10px] text-(--color-text-tertiary)">
                          ({row.transaction_count})
                        </span>
                      </span>
                      <span className="shrink-0 font-mono-tabular font-medium text-(--color-text)">
                        {formatAdminMoney(row.total_amount_minor, row.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <AdminEmpty icon={Wallet} title="No verified revenue in this window" />
          )}
        </AdminPanel>
      </section>

      {/* Leaderboards */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <AdminPanel
          title="Top spenders"
          description="Accounts with the highest verified revenue in this window."
          icon={Coins}
          actions={
            <button
              type="button"
              onClick={onOpenUsers}
              className="text-[11px] font-medium text-(--color-system-blue) hover:underline cursor-pointer"
            >
              Open directory
            </button>
          }
        >
          {data && data.top_spenders.length > 0 ? (
            <ol className="divide-y divide-(--color-border)/40">
              {data.top_spenders.map((row, idx) => (
                <li key={row.user_id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-(--seg-track-bg) font-mono-tabular text-[10px] font-semibold text-(--color-text-secondary)">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-(--color-text)">
                        {row.email || row.user_id}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-(--color-text-tertiary)">
                        {row.payment_count} payment{row.payment_count === 1 ? '' : 's'}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono-tabular text-xs font-semibold text-(--color-text)">
                    {row.revenue_ngn_minor > 0 && (
                      <div>{formatAdminMoney(row.revenue_ngn_minor, 'NGN')}</div>
                    )}
                    {row.revenue_usd_minor > 0 && (
                      <div className="text-(--color-success)">
                        {formatAdminMoney(row.revenue_usd_minor, 'USD')}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <AdminEmpty icon={Coins} title="No paying accounts yet" hint="Verified checkouts will rank here." />
          )}
        </AdminPanel>

        <AdminPanel
          title="Most active creators"
          description="Accounts generating the most characters in this window."
          icon={Activity}
        >
          {data && data.top_creators.length > 0 ? (
            <ol className="divide-y divide-(--color-border)/40">
              {data.top_creators.map((row, idx) => (
                <li key={row.user_id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-(--seg-track-bg) font-mono-tabular text-[10px] font-semibold text-(--color-text-secondary)">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-(--color-text)">
                        {row.email || row.user_id}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-(--color-text-tertiary)">
                        {row.completed_jobs.toLocaleString()} completed job
                        {row.completed_jobs === 1 ? '' : 's'}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono-tabular text-xs font-semibold text-(--color-text)">
                    {row.chars_generated.toLocaleString()} chars
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <AdminEmpty icon={Activity} title="No creator activity yet" />
          )}
        </AdminPanel>
      </section>

      {/* Secondary trend: characters */}
      <AdminPanel
        title="Character throughput"
        description="Total characters synthesized per day (completed jobs only)."
        icon={TrendingUp}
      >
        {data ? (
          <AreaChart
            points={charPoints}
            labels={revenueLabels}
            formatValue={(value) => `${value.toLocaleString()} chars`}
            accent="var(--color-system-blue)"
          />
        ) : (
          <AdminEmpty icon={TrendingUp} title="No throughput data" />
        )}
      </AdminPanel>
    </div>
  );
};
