import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  AbuseReportRecord,
  AbuseReportStatus,
  AdminAuditLogRecord,
  AdminOverviewResponse,
  AdminSettingsState,
  CreatePromoCodeRequest,
  PromoCodeRecord,
  UpdateAdminSettingsRequest,
} from '../../../../shared';
import { BrandLogo } from '../../components/common/BrandLogo';
import { ThemeToggle } from '../../components/common/ThemeToggle';
import { apiService } from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { useToastStore } from '../../stores/useToastStore';
import { AdminOperationsTab } from './admin/AdminOperationsTab';
import { AdminOverviewTab } from './admin/AdminOverviewTab';
import { AdminUsersTab } from './admin/AdminUsersTab';

type AdminTabId = 'overview' | 'users' | 'operations';

export const WebAdminShell: React.FC = () => {
  const { user, initialized, logout } = useAuthStore();
  const { showToast } = useToastStore();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [settings, setSettings] = useState<AdminSettingsState | null>(null);
  const [reports, setReports] = useState<AbuseReportRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRecord[]>([]);
  const [promoCodes, setPromoCodes] = useState<PromoCodeRecord[]>([]);
  const [reportFilter, setReportFilter] = useState<'' | AbuseReportStatus>('open');

  const [loading, setLoading] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);

  const loadAllAdminData = useCallback(
    async (filterValue = reportFilter) => {
      if (!user || user.role !== 'admin') return;
      setLoading(true);
      setAccessError(null);
      try {
        const [ov, st, rp, lg, pr] = await Promise.all([
          apiService.getAdminOverview(),
          apiService.getAdminSettings(),
          apiService.getAdminAbuseReports(filterValue, 50),
          apiService.getAdminAuditLogs(50),
          apiService.getAdminPromoCodes(50),
        ]);
        setOverview(ov);
        setSettings(st);
        setReports(rp.reports);
        setAuditLogs(lg.logs);
        setPromoCodes(pr.promo_codes);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load Admin Control Center.';
        setAccessError(msg);
      } finally {
        setLoading(false);
      }
    },
    [reportFilter, user]
  );

  useEffect(() => {
    if (!initialized || !user || user.role !== 'admin') return;
    let cancelled = false;

    void Promise.all([
      apiService.getAdminOverview(),
      apiService.getAdminSettings(),
      apiService.getAdminAbuseReports(reportFilter, 50),
      apiService.getAdminAuditLogs(50),
      apiService.getAdminPromoCodes(50),
    ])
      .then(([ov, st, rp, lg, pr]) => {
        if (cancelled) return;
        setAccessError(null);
        setOverview(ov);
        setSettings(st);
        setReports(rp.reports);
        setAuditLogs(lg.logs);
        setPromoCodes(pr.promo_codes);
      })
      .catch((err) => {
        if (cancelled) return;
        setAccessError(
          err instanceof Error ? err.message : 'Unable to load Admin Control Center.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [initialized, user, reportFilter]);

  const handleSaveSettings = async (patch: UpdateAdminSettingsRequest) => {
    try {
      const updated = await apiService.updateAdminSettings(patch);
      setSettings(updated);
      showToast({
        type: 'success',
        title: 'Runtime Settings Updated',
        message: 'Changes applied immediately across signup and checkout.',
      });
      await loadAllAdminData();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Unable to update settings',
        message: err instanceof Error ? err.message : 'Please check input values.',
      });
      throw err;
    }
  };

  const handleUpdateReportStatus = async (reportId: string, status: AbuseReportStatus) => {
    try {
      await apiService.updateAdminAbuseReportStatus(reportId, status);
      showToast({
        type: 'success',
        title: `Report marked ${status}`,
      });
      await loadAllAdminData();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Unable to update report',
        message: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const handleCreatePromoCode = async (payload: CreatePromoCodeRequest) => {
    try {
      const { promo_code } = await apiService.createAdminPromoCode(payload);
      showToast({
        type: 'success',
        title: `Promo Code Created: ${promo_code.code}`,
        message: `+${promo_code.bonus_chars.toLocaleString()} credits per user claim.`,
      });
      await loadAllAdminData();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Unable to create promo code',
        message: err instanceof Error ? err.message : 'Please check input values.',
      });
      throw err;
    }
  };

  const handleTogglePromoCode = async (promoId: string, isActive: boolean) => {
    try {
      const { promo_code } = await apiService.updateAdminPromoCode(promoId, { is_active: isActive });
      showToast({
        type: 'success',
        title: `${promo_code.code} ${isActive ? 'activated' : 'paused'}`,
      });
      await loadAllAdminData();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Unable to update promo code',
        message: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  if (!initialized) {
    return (
      <div className="min-h-screen voicey-atmosphere text-(--color-text) flex items-center justify-center p-4">
        <div className="voicey-glass-card rounded-[20px] px-6 py-5 flex items-center gap-3 text-sm text-(--color-text-secondary)">
          <Loader2 className="w-4 h-4 animate-spin text-(--color-system-blue)" />
          <span>Verifying session…</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== 'admin') {
    return (
      <div className="min-h-screen voicey-atmosphere text-(--color-text) flex items-center justify-center px-4 py-10">
        <div className="voicey-glass-card rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-4 text-center">
          <div className="w-12 h-12 rounded-full bg-(--color-danger-soft) border border-(--color-danger)/35 text-(--color-danger) flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-semibold text-(--color-text)">403 · Access Restricted</h1>
          <p className="text-xs leading-relaxed text-(--color-text-secondary)">
            Your signed-in account ({user.email}) does not hold administrator privileges.
          </p>
          <Link
            to="/app"
            className="rounded-full bg-(--color-primary) hover:bg-(--color-primary-hover) text-white px-5 py-2.5 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Studio</span>
          </Link>
        </div>
      </div>
    );
  }

  const openReportCount = overview?.moderation.open_abuse_reports ?? 0;

  return (
    <div className="min-h-screen voicey-atmosphere text-(--color-text) pb-12">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 px-3 sm:px-6 pt-3">
        <div className="max-w-7xl mx-auto voicey-glass-nav rounded-[20px] px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-(--color-primary-soft) border border-(--color-system-blue)/35 flex items-center justify-center text-(--color-system-blue) shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-sm sm:text-base font-semibold text-(--color-text) inline-flex items-center gap-2">
                  <BrandLogo variant="wordmark" size="xs" />
                  <span className="text-(--color-text-tertiary)" aria-hidden="true">·</span>
                  <span>Admin Control Center</span>
                </h1>
                <span className="voicey-glass-pill rounded-full px-2.5 py-0.5 text-[10px] font-mono-tabular font-semibold uppercase text-(--color-text-secondary)">
                  {overview?.environment || 'cloud'}
                </span>
                {overview && (
                  <span
                    className={[
                      'rounded-full px-2.5 py-0.5 text-[10px] font-semibold inline-flex items-center gap-1',
                      overview.zero_trust_configured
                        ? 'bg-(--color-success-soft) text-(--color-success)'
                        : 'bg-(--color-warning-soft) text-(--color-warning)',
                    ].join(' ')}
                  >
                    <ShieldCheck className="w-3 h-3" />
                    {overview.zero_trust_configured
                      ? 'Zero Trust Dual-Lock Active'
                      : 'App RBAC Mode'}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-(--color-text-secondary) truncate">{user.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle compact />
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadAllAdminData()}
              className="voicey-glass-pill rounded-full px-3 py-1.5 text-xs font-medium text-(--color-text) inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <Link
              to="/app"
              className="voicey-glass-pill rounded-full px-3.5 py-1.5 text-xs font-medium text-(--color-text) inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Studio</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                void logout().then(() => navigate('/', { replace: true }));
              }}
              aria-label="Sign out"
              className="voicey-glass-pill w-8 h-8 rounded-full flex items-center justify-center text-(--color-danger) cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-3 sm:px-6 pt-5 space-y-5">
        {/* Segmented Navigation Tabs */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="voicey-glass-pill rounded-full p-1 inline-flex items-center gap-1 text-xs max-w-full overflow-x-auto no-scrollbar">
            {(
              [
                ['overview', 'Overview'],
                ['users', 'Users & Credits'],
                [
                  'operations',
                  openReportCount > 0
                    ? `Operations & Audit (${openReportCount})`
                    : 'Operations & Audit',
                ],
              ] as const
            ).map(([tabKey, label]) => (
              <button
                key={tabKey}
                type="button"
                onClick={() => setActiveTab(tabKey)}
                className={[
                  'rounded-full px-3.5 sm:px-4 py-1.5 font-medium whitespace-nowrap transition-all cursor-pointer shrink-0',
                  activeTab === tabKey
                    ? 'voicey-segment-active text-(--color-text)'
                    : 'text-(--color-text-secondary) hover:text-(--color-text)',
                ].join(' ')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Access / Zero Trust Block Notice */}
        {accessError && (
          <div
            role="alert"
            className="voicey-glass-card rounded-[20px] border border-(--color-danger)/40 bg-(--color-danger-soft) p-5 space-y-2"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-(--color-danger)">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Admin Access Blocked or Failed to Load</span>
            </div>
            <p className="text-xs text-(--color-text) leading-relaxed">{accessError}</p>
            <p className="text-[11px] text-(--color-text-secondary)">
              If Cloudflare Zero Trust Access is active on this environment, verify your Cloudflare
              Access OTP session matches your Voicey admin email ({user.email}).
            </p>
          </div>
        )}

        {/* Active Section */}
        {activeTab === 'overview' && overview && (
          <AdminOverviewTab
            overview={overview}
            onOpenUsers={() => setActiveTab('users')}
            onOpenAbuseQueue={() => {
              setReportFilter('open');
              setActiveTab('operations');
            }}
          />
        )}

        {activeTab === 'overview' && !overview && !accessError && (
          <div className="voicey-glass-card rounded-[22px] py-16 flex items-center justify-center gap-2.5 text-xs text-(--color-text-secondary)">
            <Loader2 className="w-4 h-4 animate-spin text-(--color-system-blue)" />
            <span>Loading admin telemetry…</span>
          </div>
        )}

        {activeTab === 'users' && (
          <AdminUsersTab currentAdminId={user.id} onDataChanged={() => loadAllAdminData()} />
        )}

        {activeTab === 'operations' && (
          <AdminOperationsTab
            settings={settings}
            reports={reports}
            auditLogs={auditLogs}
            promoCodes={promoCodes}
            reportFilter={reportFilter}
            onChangeReportFilter={(nextFilter) => setReportFilter(nextFilter)}
            onSaveSettings={handleSaveSettings}
            onUpdateReportStatus={handleUpdateReportStatus}
            onCreatePromoCode={handleCreatePromoCode}
            onTogglePromoCode={handleTogglePromoCode}
          />
        )}
      </main>
    </div>
  );
};
