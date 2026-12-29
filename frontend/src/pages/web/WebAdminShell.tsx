import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  CreditCard,
  Flag,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import type {
  AbuseReportRecord,
  AbuseReportStatus,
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
import { useSeo } from '../../hooks/useSeo';
import { AdminAbuseTab } from './admin/AdminAbuseTab';
import { AdminAnalyticsTab } from './admin/AdminAnalyticsTab';
import { AdminAuditTab } from './admin/AdminAuditTab';
import { AdminOverviewTab, type AdminSectionId } from './admin/AdminOverviewTab';
import { AdminPaymentsTab } from './admin/AdminPaymentsTab';
import { AdminPromoTab } from './admin/AdminPromoTab';
import { AdminSettingsTab } from './admin/AdminSettingsTab';
import { AdminUsersTab } from './admin/AdminUsersTab';

interface AdminNavLink {
  id: AdminSectionId;
  label: string;
  icon: typeof LayoutDashboard;
}

interface AdminNavGroup {
  label: string;
  links: AdminNavLink[];
}

const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    label: 'Overview',
    links: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    label: 'Growth',
    links: [
      { id: 'users', label: 'Users & credits', icon: Users },
      { id: 'payments', label: 'Payments', icon: CreditCard },
      { id: 'promos', label: 'Promo codes', icon: Ticket },
    ],
  },
  {
    label: 'Moderation',
    links: [{ id: 'abuse', label: 'Abuse reports', icon: Flag }],
  },
  {
    label: 'System',
    links: [
      { id: 'audit', label: 'Security & audit', icon: ShieldCheck },
      { id: 'settings', label: 'Runtime settings', icon: Settings },
    ],
  },
];

const VALID_SECTIONS = new Set<string>(ADMIN_NAV_GROUPS.flatMap((group) => group.links.map((l) => l.id)));

function sectionFromPath(pathname: string): AdminSectionId {
  const match = /^\/admin\/?([^/]+)?/.exec(pathname);
  const candidate = match?.[1] || 'overview';
  return (VALID_SECTIONS.has(candidate) ? candidate : 'overview') as AdminSectionId;
}

export const WebAdminShell: React.FC = () => {
  const { user, initialized, logout } = useAuthStore();
  const { showToast } = useToastStore();
  const navigate = useNavigate();
  const location = useLocation();

  const activeSection = sectionFromPath(location.pathname);

  useSeo({
    title: 'Admin — Voicey',
    description: 'Voicey administration console.',
    noindex: true,
  });

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [settings, setSettings] = useState<AdminSettingsState | null>(null);
  const [reports, setReports] = useState<AbuseReportRecord[]>([]);
  const [promoCodes, setPromoCodes] = useState<PromoCodeRecord[]>([]);
  const [reportFilter, setReportFilter] = useState<'' | AbuseReportStatus>('open');
  const [loading, setLoading] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const goToSection = useCallback(
    (section: AdminSectionId) => {
      setDrawerOpen(false);
      navigate(section === 'overview' ? '/admin' : `/admin/${section}`);
    },
    [navigate]
  );

  const loadAllAdminData = useCallback(
    async (filterValue = reportFilter) => {
      if (!user || user.role !== 'admin') return;
      setLoading(true);
      setAccessError(null);
      try {
        const [ov, st, rp, pr] = await Promise.all([
          apiService.getAdminOverview(),
          apiService.getAdminSettings(),
          apiService.getAdminAbuseReports(filterValue, 50),
          apiService.getAdminPromoCodes(50),
        ]);
        setOverview(ov);
        setSettings(st);
        setReports(rp.reports);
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
    if (!initialized || !user || user.role !== 'admin') return undefined;
    let cancelled = false;

    void Promise.all([
      apiService.getAdminOverview(),
      apiService.getAdminSettings(),
      apiService.getAdminAbuseReports(reportFilter, 50),
      apiService.getAdminPromoCodes(50),
    ])
      .then(([ov, st, rp, pr]) => {
        if (cancelled) return;
        setAccessError(null);
        setOverview(ov);
        setSettings(st);
        setReports(rp.reports);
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

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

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
            className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-5 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Studio</span>
          </Link>
        </div>
      </div>
    );
  }

  const openReportCount = overview?.moderation.open_abuse_reports ?? 0;

  const renderNav = () => (
    <nav className="space-y-5" aria-label="Admin navigation">
      {ADMIN_NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <p className="px-3 pb-2 font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.16em] text-(--color-text-tertiary)">
            {group.label}
          </p>
          <div className="space-y-0.5">
            {group.links.map((link) => {
              const Icon = link.icon;
              const selected = activeSection === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => goToSection(link.id)}
                  aria-current={selected ? 'page' : undefined}
                  className={[
                    'w-full cursor-pointer items-center justify-between gap-2 rounded-full px-3 py-2.5 text-[13px] transition-colors inline-flex',
                    selected
                      ? 'voicey-segment-active font-semibold text-(--color-text)'
                      : 'font-medium text-(--color-text-secondary) hover:bg-(--color-surface-muted)/50 hover:text-(--color-text)',
                  ].join(' ')}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={[
                        'h-4 w-4 shrink-0',
                        selected ? 'text-(--color-system-blue)' : 'text-(--color-text-tertiary)',
                      ].join(' ')}
                    />
                    <span className="truncate">{link.label}</span>
                  </span>
                  {link.id === 'abuse' && openReportCount > 0 && (
                    <span className="rounded-full bg-(--color-warning-soft) px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-(--color-warning)">
                      {openReportCount > 99 ? '99+' : openReportCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen voicey-atmosphere text-(--color-text) lg:flex">
      {/* Mobile drawer backdrop */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={[
          'fixed inset-y-0 left-0 z-50 w-68 max-w-[84vw] flex flex-col border-r border-(--glass-border) bg-(--glass-nav-bg) backdrop-blur-2xl transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:z-auto',
          drawerOpen ? 'translate-x-0' : '-translate-x-full',
        ].join(' ')}
        aria-label="Admin sidebar"
      >
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-(--color-hairline) px-4">
          <Link
            to="/admin"
            onClick={() => setDrawerOpen(false)}
            className="flex min-w-0 items-center gap-2"
            aria-label="Voicey admin home"
          >
            <BrandLogo variant="wordmark" size="xs" />
            <span className="voicey-glass-pill rounded-full px-2 py-0.5 font-mono-tabular text-[9px] font-semibold uppercase tracking-[0.1em] text-(--color-text-secondary)">
              Admin
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation"
            className="voicey-glass-pill inline-flex h-8 w-8 items-center justify-center rounded-full text-(--color-text-secondary) cursor-pointer lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 voicey-scroll-slim">
          {renderNav()}
        </div>

        <div className="shrink-0 space-y-2 border-t border-(--color-hairline) p-3">
          <div className="voicey-glass-inner rounded-xl px-3 py-2.5">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-(--color-system-blue)" />
              <span className="truncate text-[11px] font-semibold text-(--color-text)">
                {user.email}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className="voicey-glass-pill rounded-full px-2 py-0.5 font-mono-tabular text-[9px] font-semibold uppercase text-(--color-text-secondary)">
                {overview?.environment || 'cloud'}
              </span>
              {overview && (
                <span
                  className={[
                    'rounded-full px-2 py-0.5 text-[9px] font-semibold',
                    overview.zero_trust_configured
                      ? 'bg-(--color-success-soft) text-(--color-success)'
                      : 'bg-(--color-warning-soft) text-(--color-warning)',
                  ].join(' ')}
                >
                  {overview.zero_trust_configured ? 'Zero Trust' : 'App RBAC'}
                </span>
              )}
            </div>
          </div>

          <Link
            to="/app"
            className="voicey-glass-pill voicey-pressable voicey-focus-ring flex h-9 w-full items-center justify-center gap-2 rounded-full text-[12px] font-semibold text-(--color-text)"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Studio</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              void logout().then(() => navigate('/', { replace: true }));
            }}
            className="flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-(--color-danger)/25 bg-(--color-danger-soft) text-[12px] font-semibold text-(--color-danger) transition-colors hover:bg-(--color-danger) hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      {/* Main column */}
      <div className="min-w-0 flex-1">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-(--color-hairline) bg-(--glass-nav-bg) px-3 backdrop-blur-2xl lg:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open admin navigation"
            aria-expanded={drawerOpen}
            className="voicey-glass-pill inline-flex h-9 w-9 items-center justify-center rounded-full text-(--color-text) cursor-pointer"
          >
            <Menu className="h-4.5 w-4.5" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <BrandLogo variant="wordmark" size="xs" />
            <span className="truncate text-xs font-semibold text-(--color-text-secondary)">
              Admin
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <ThemeToggle compact />
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadAllAdminData()}
              aria-label="Refresh admin data"
              className="voicey-glass-pill inline-flex h-9 w-9 items-center justify-center rounded-full text-(--color-text) cursor-pointer disabled:opacity-45"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </header>

        {/* Desktop utility bar */}
        <header className="sticky top-0 z-30 hidden h-14 items-center justify-between gap-3 border-b border-(--color-hairline) bg-(--glass-nav-bg) px-6 backdrop-blur-2xl lg:flex">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-(--color-text)">Admin Control Center</span>
              <span className="voicey-glass-pill rounded-full px-2.5 py-0.5 font-mono-tabular text-[10px] font-semibold uppercase text-(--color-text-secondary)">
                {overview?.environment || 'cloud'}
              </span>
              {overview && (
                <span
                  className={[
                    'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                    overview.zero_trust_configured
                      ? 'bg-(--color-success-soft) text-(--color-success)'
                      : 'bg-(--color-warning-soft) text-(--color-warning)',
                  ].join(' ')}
                >
                  <ShieldCheck className="h-3 w-3" />
                  {overview.zero_trust_configured
                    ? 'Zero Trust Dual-Lock Active'
                    : 'App RBAC Mode'}
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-(--color-text-secondary)">{user.email}</p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle compact />
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadAllAdminData()}
              className="voicey-glass-pill voicey-pressable voicey-focus-ring inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-medium text-(--color-text) disabled:opacity-45"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-3 py-5 pb-16 sm:px-6 lg:px-8">
          {accessError && (
            <div
              role="alert"
              className="voicey-glass-card mb-5 space-y-2 rounded-[20px] border border-(--color-danger)/40 bg-(--color-danger-soft) p-5"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-(--color-danger)">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Admin Access Blocked or Failed to Load</span>
              </div>
              <p className="text-xs text-(--color-text) leading-relaxed">{accessError}</p>
              <p className="text-[11px] text-(--color-text-secondary)">
                If Cloudflare Zero Trust Access is active on this environment, verify your
                Cloudflare Access OTP session matches your Voicey admin email ({user.email}).
              </p>
            </div>
          )}

          {activeSection === 'overview' && overview && (
            <AdminOverviewTab overview={overview} onNavigate={goToSection} />
          )}

          {activeSection === 'overview' && !overview && !accessError && (
            <div className="voicey-glass-card flex items-center justify-center gap-2.5 rounded-[22px] py-16 text-xs text-(--color-text-secondary)">
              <Loader2 className="h-4 w-4 animate-spin text-(--color-system-blue)" />
              <span>Loading admin telemetry…</span>
            </div>
          )}

          {activeSection === 'analytics' && (
            <AdminAnalyticsTab onOpenUsers={() => goToSection('users')} />
          )}

          {activeSection === 'users' && (
            <AdminUsersTab currentAdminId={user.id} onDataChanged={() => loadAllAdminData()} />
          )}

          {activeSection === 'payments' && <AdminPaymentsTab />}

          {activeSection === 'promos' && (
            <AdminPromoTab
              promoCodes={promoCodes}
              onCreatePromoCode={handleCreatePromoCode}
              onTogglePromoCode={handleTogglePromoCode}
            />
          )}

          {activeSection === 'abuse' && (
            <AdminAbuseTab
              reports={reports}
              reportFilter={reportFilter}
              onChangeReportFilter={(nextFilter) => setReportFilter(nextFilter)}
              onUpdateReportStatus={handleUpdateReportStatus}
            />
          )}

          {activeSection === 'audit' && <AdminAuditTab />}

          {activeSection === 'settings' && (
            <AdminSettingsTab settings={settings} onSaveSettings={handleSaveSettings} />
          )}
        </main>
      </div>
    </div>
  );
};
