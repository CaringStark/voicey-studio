import React, { useState } from 'react';
import {
  Check,
  Copy,
  Flag,
  History,
  Loader2,
  Plus,
  Save,
  SlidersHorizontal,
  Ticket,
} from 'lucide-react';
import type {
  AbuseReportRecord,
  AbuseReportStatus,
  AdminAuditLogRecord,
  AdminSettingsState,
  CreatePromoCodeRequest,
  PromoCodeRecord,
  UpdateAdminSettingsRequest,
} from '../../../../../shared';
import { formatAdminDate } from './adminFormat';

interface AdminOperationsTabProps {
  settings: AdminSettingsState | null;
  reports: AbuseReportRecord[];
  auditLogs: AdminAuditLogRecord[];
  promoCodes: PromoCodeRecord[];
  reportFilter: '' | AbuseReportStatus;
  onChangeReportFilter: (filter: '' | AbuseReportStatus) => void;
  onSaveSettings: (patch: UpdateAdminSettingsRequest) => Promise<void>;
  onUpdateReportStatus: (reportId: string, status: AbuseReportStatus) => Promise<void>;
  onCreatePromoCode: (payload: CreatePromoCodeRequest) => Promise<void>;
  onTogglePromoCode: (promoId: string, isActive: boolean) => Promise<void>;
}

const SettingsControlForm: React.FC<{
  settings: AdminSettingsState;
  onSaveSettings: (patch: UpdateAdminSettingsRequest) => Promise<void>;
}> = ({ settings, onSaveSettings }) => {
  const [registrationEnabled, setRegistrationEnabled] = useState(settings.registration_enabled);
  const [signupBonusStr, setSignupBonusStr] = useState(String(settings.signup_bonus_chars));
  const [gatewayEnabled, setGatewayEnabled] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(settings.gateways.map((g) => [g.id, g.enabled]))
  );
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bonus = Number.parseInt(signupBonusStr, 10);
    if (!Number.isFinite(bonus) || bonus < 0 || bonus > 100_000) return;

    setSaving(true);
    try {
      await onSaveSettings({
        registration_enabled: registrationEnabled,
        signup_bonus_chars: bonus,
        gateway_squad_enabled: gatewayEnabled.squad ?? true,
        gateway_bachs_enabled: gatewayEnabled.bachs ?? true,
        gateway_nexapay_enabled: gatewayEnabled.nexapay ?? true,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <label className="voicey-glass-inner rounded-2xl p-4 flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-xs font-semibold text-(--color-text)">Public Registration</div>
            <div className="text-[11px] text-(--color-text-secondary) mt-0.5">
              Allow new accounts via /signup
            </div>
          </div>
          <input
            type="checkbox"
            checked={registrationEnabled}
            onChange={(e) => setRegistrationEnabled(e.target.checked)}
            className="w-4 h-4 accent-(--color-primary)"
          />
        </label>

        <div className="voicey-glass-inner rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <label
              htmlFor="admin-signup-bonus"
              className="text-xs font-semibold text-(--color-text) block"
            >
              Verified Signup Bonus
            </label>
            <div className="text-[11px] text-(--color-text-secondary)">
              Starter characters granted after email check (0–100,000)
            </div>
          </div>
          <input
            id="admin-signup-bonus"
            type="number"
            min={0}
            max={100000}
            value={signupBonusStr}
            onChange={(e) => setSignupBonusStr(e.target.value)}
            className="w-28 rounded-[10px] px-3 py-1.5 text-xs font-mono-tabular bg-(--color-surface-muted) border border-(--color-border) text-(--color-text) text-right focus:outline-none focus:border-(--color-system-blue)"
          />
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-semibold text-(--color-text)">Payment Gateways</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {settings.gateways.map((gateway) => {
            const enabled = gatewayEnabled[gateway.id] ?? gateway.enabled;
            return (
              <label
                key={gateway.id}
                className="voicey-glass-inner rounded-2xl p-3.5 flex items-start justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-xs font-semibold text-(--color-text)">{gateway.name}</div>
                  <div className="text-[10px] text-(--color-text-secondary)">
                    {gateway.currencies.join(' / ')}
                  </div>
                  <span
                    className={[
                      'inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold',
                      gateway.configured
                        ? 'bg-(--color-success-soft) text-(--color-success)'
                        : 'bg-(--color-warning-soft) text-(--color-warning)',
                    ].join(' ')}
                  >
                    {gateway.configured ? 'Keys configured' : 'Missing secret'}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) =>
                    setGatewayEnabled((prev) => ({
                      ...prev,
                      [gateway.id]: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 mt-0.5 accent-(--color-primary)"
                />
              </label>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-(--color-primary) hover:bg-(--color-primary-hover) text-white px-5 py-2 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          <span>{saving ? 'Saving…' : 'Save Runtime Settings'}</span>
        </button>
      </div>
    </form>
  );
};

export const AdminOperationsTab: React.FC<AdminOperationsTabProps> = ({
  settings,
  reports,
  auditLogs,
  promoCodes,
  reportFilter,
  onChangeReportFilter,
  onSaveSettings,
  onUpdateReportStatus,
  onCreatePromoCode,
  onTogglePromoCode,
}) => {
  const [updatingReportId, setUpdatingReportId] = useState<string | null>(null);
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [promoBonusStr, setPromoBonusStr] = useState('5000');
  const [promoMaxUsesStr, setPromoMaxUsesStr] = useState('25');
  const [promoExpiresDaysStr, setPromoExpiresDaysStr] = useState('30');
  const [promoNote, setPromoNote] = useState('');
  const [creatingPromo, setCreatingPromo] = useState(false);
  const [togglingPromoId, setTogglingPromoId] = useState<string | null>(null);
  const [copiedPromoCode, setCopiedPromoCode] = useState<string | null>(null);
  const [renderNowIso, setRenderNowIso] = useState(() => new Date().toISOString());

  const handleGenerateRandomCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    for (let i = 0; i < 6; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)] ?? 'X';
    }
    setPromoCodeInput(`BETA-${suffix}`);
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = promoCodeInput.trim().toUpperCase();
    const bonus = Number.parseInt(promoBonusStr, 10);
    if (!cleanCode || !Number.isFinite(bonus) || bonus < 100) return;

    const maxUses = promoMaxUsesStr.trim() ? Number.parseInt(promoMaxUsesStr, 10) : null;
    const expiresDays = promoExpiresDaysStr.trim()
      ? Number.parseInt(promoExpiresDaysStr, 10)
      : null;

    setCreatingPromo(true);
    try {
      await onCreatePromoCode({
        code: cleanCode,
        bonus_chars: bonus,
        max_redemptions: maxUses && Number.isFinite(maxUses) ? maxUses : null,
        expires_in_days: expiresDays && Number.isFinite(expiresDays) ? expiresDays : null,
        note: promoNote.trim() || undefined,
      });
      setPromoCodeInput('');
      setPromoNote('');
      setRenderNowIso(new Date().toISOString());
    } finally {
      setCreatingPromo(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedPromoCode(code);
      window.setTimeout(() => setCopiedPromoCode((c) => (c === code ? null : c)), 1800);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  const handleReportAction = async (id: string, status: AbuseReportStatus) => {
    setUpdatingReportId(id);
    try {
      await onUpdateReportStatus(id, status);
    } finally {
      setUpdatingReportId(null);
    }
  };

  const settingsVersionKey = settings
    ? `${settings.registration_enabled}-${settings.signup_bonus_chars}-${settings.gateways
        .map((g) => `${g.id}:${g.enabled}`)
        .join(',')}`
    : 'empty';

  return (
    <div className="space-y-6">
      {/* Operational Switches */}
      <section className="voicey-glass-card rounded-[22px] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-(--color-system-blue)" />
          <h3 className="text-sm font-semibold text-(--color-text)">
            Operational Switches &amp; Gateways
          </h3>
        </div>

        {settings ? (
          <SettingsControlForm
            key={settingsVersionKey}
            settings={settings}
            onSaveSettings={onSaveSettings}
          />
        ) : (
          <div className="py-6 text-center text-xs text-(--color-text-secondary)">
            Loading runtime settings…
          </div>
        )}
      </section>

      {/* Promo & Beta Invite Voucher Codes */}
      <section className="voicey-glass-card rounded-[22px] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Ticket className="w-4 h-4 text-(--color-system-blue)" />
            <h3 className="text-sm font-semibold text-(--color-text)">
              Promo &amp; Beta Voucher Codes ({promoCodes.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={handleGenerateRandomCode}
            className="voicey-glass-pill rounded-full px-3 py-1 text-[11px] font-medium text-(--color-system-blue) cursor-pointer"
          >
            Generate Random Code
          </button>
        </div>

        <form onSubmit={(e) => void handleCreatePromo(e)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
          <label className="lg:col-span-3 space-y-1 text-[11px]">
            <span className="text-(--color-text-secondary) font-medium block">Code</span>
            <input
              type="text"
              required
              maxLength={32}
              value={promoCodeInput}
              onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
              placeholder="e.g. BETA5K"
              className="w-full rounded-[10px] px-3 py-2 text-xs font-mono-tabular uppercase bg-(--color-surface-muted) border border-(--color-border) text-(--color-text) focus:outline-none focus:border-(--color-system-blue)"
            />
          </label>

          <label className="lg:col-span-2 space-y-1 text-[11px]">
            <span className="text-(--color-text-secondary) font-medium block">Bonus Credits</span>
            <input
              type="number"
              required
              min={100}
              max={500000}
              value={promoBonusStr}
              onChange={(e) => setPromoBonusStr(e.target.value)}
              className="w-full rounded-[10px] px-3 py-2 text-xs font-mono-tabular bg-(--color-surface-muted) border border-(--color-border) text-(--color-text) focus:outline-none focus:border-(--color-system-blue)"
            />
          </label>

          <label className="lg:col-span-2 space-y-1 text-[11px]">
            <span className="text-(--color-text-secondary) font-medium block">Max Uses</span>
            <input
              type="number"
              min={1}
              max={100000}
              value={promoMaxUsesStr}
              onChange={(e) => setPromoMaxUsesStr(e.target.value)}
              placeholder="Unlimited"
              className="w-full rounded-[10px] px-3 py-2 text-xs font-mono-tabular bg-(--color-surface-muted) border border-(--color-border) text-(--color-text) focus:outline-none focus:border-(--color-system-blue)"
            />
          </label>

          <label className="lg:col-span-2 space-y-1 text-[11px]">
            <span className="text-(--color-text-secondary) font-medium block">Expires (Days)</span>
            <input
              type="number"
              min={1}
              max={365}
              value={promoExpiresDaysStr}
              onChange={(e) => setPromoExpiresDaysStr(e.target.value)}
              placeholder="Never"
              className="w-full rounded-[10px] px-3 py-2 text-xs font-mono-tabular bg-(--color-surface-muted) border border-(--color-border) text-(--color-text) focus:outline-none focus:border-(--color-system-blue)"
            />
          </label>

          <label className="lg:col-span-2 space-y-1 text-[11px]">
            <span className="text-(--color-text-secondary) font-medium block">Note (Optional)</span>
            <input
              type="text"
              maxLength={160}
              value={promoNote}
              onChange={(e) => setPromoNote(e.target.value)}
              placeholder="Beta testers"
              className="w-full rounded-[10px] px-3 py-2 text-xs bg-(--color-surface-muted) border border-(--color-border) text-(--color-text) focus:outline-none focus:border-(--color-system-blue)"
            />
          </label>

          <button
            type="submit"
            disabled={creatingPromo || !promoCodeInput.trim()}
            className="lg:col-span-1 rounded-full bg-(--color-primary) hover:bg-(--color-primary-hover) disabled:opacity-45 text-white px-3.5 py-2 text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
            title="Create promo code"
          >
            {creatingPromo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span className="lg:hidden">Create</span>
          </button>
        </form>

        {promoCodes.length === 0 ? (
          <div className="voicey-glass-inner rounded-2xl px-4 py-6 text-center text-xs text-(--color-text-secondary)">
            No promo codes created yet.
          </div>
        ) : (
          <div className="space-y-2">
            {promoCodes.map((promo) => {
              const expired = Boolean(promo.expires_at && promo.expires_at <= renderNowIso);
              const maxedOut =
                promo.max_redemptions !== null && promo.redeemed_count >= promo.max_redemptions;
              const toggling = togglingPromoId === promo.id;

              return (
                <div
                  key={promo.id}
                  className="voicey-glass-inner rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-tabular font-semibold text-(--color-text) tracking-wide">
                        {promo.code}
                      </span>
                      <span className="font-mono-tabular text-(--color-system-blue) font-semibold">
                        +{promo.bonus_chars.toLocaleString()} credits
                      </span>
                      <span
                        className={[
                          'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                          !promo.is_active
                            ? 'bg-(--color-surface-muted) text-(--color-text-tertiary)'
                            : expired || maxedOut
                              ? 'bg-(--color-warning-soft) text-(--color-warning)'
                              : 'bg-(--color-success-soft) text-(--color-success)',
                        ].join(' ')}
                      >
                        {!promo.is_active
                          ? 'Paused'
                          : expired
                            ? 'Expired'
                            : maxedOut
                              ? 'Limit Hit'
                              : 'Active'}
                      </span>
                    </div>

                    <div className="text-[11px] text-(--color-text-secondary) font-mono-tabular flex flex-wrap gap-2.5">
                      <span>
                        Uses: {promo.redeemed_count} /{' '}
                        {promo.max_redemptions === null ? '∞' : promo.max_redemptions}
                      </span>
                      {promo.expires_at && <span>Expires {formatAdminDate(promo.expires_at)}</span>}
                      {promo.note && <span className="font-sans">· {promo.note}</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopyCode(promo.code)}
                      className="voicey-glass-pill rounded-full px-3 py-1 text-[11px] font-medium text-(--color-text-secondary) hover:text-(--color-text) inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedPromoCode === promo.code ? (
                        <Check className="w-3 h-3 text-(--color-success)" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedPromoCode === promo.code ? 'Copied' : 'Copy'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={toggling}
                      onClick={() => {
                        setTogglingPromoId(promo.id);
                        void onTogglePromoCode(promo.id, !promo.is_active).finally(() =>
                          setTogglingPromoId(null)
                        );
                      }}
                      className={[
                        'voicey-glass-pill rounded-full px-3 py-1 text-[11px] font-medium cursor-pointer disabled:opacity-45',
                        promo.is_active ? 'text-(--color-warning)' : 'text-(--color-success)',
                      ].join(' ')}
                    >
                      {promo.is_active ? 'Pause' : 'Activate'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Abuse Reports Queue */}
      <section className="voicey-glass-card rounded-[22px] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Flag className="w-4 h-4 text-(--color-warning)" />
            <h3 className="text-sm font-semibold text-(--color-text)">
              Audio Moderation &amp; Abuse Reports ({reports.length})
            </h3>
          </div>

          <div className="voicey-glass-pill rounded-full p-1 inline-flex items-center gap-1 text-[11px]">
            {(
              [
                ['', 'All'],
                ['open', 'Open'],
                ['reviewed', 'Reviewed'],
                ['dismissed', 'Dismissed'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => onChangeReportFilter(value)}
                className={[
                  'rounded-full px-3 py-1 font-medium cursor-pointer transition-all',
                  reportFilter === value
                    ? 'voicey-segment-active text-(--color-text)'
                    : 'text-(--color-text-secondary)',
                ].join(' ')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {reports.length === 0 ? (
          <div className="voicey-glass-inner rounded-2xl px-4 py-6 text-center text-xs text-(--color-text-secondary)">
            No abuse reports match the selected filter.
          </div>
        ) : (
          <div className="space-y-2.5">
            {reports.map((report) => {
              const busy = updatingReportId === report.id;
              return (
                <div
                  key={report.id}
                  className="voicey-glass-inner rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={[
                          'rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize',
                          report.status === 'open'
                            ? 'bg-(--color-warning-soft) text-(--color-warning)'
                            : report.status === 'reviewed'
                              ? 'bg-(--color-success-soft) text-(--color-success)'
                              : 'bg-(--color-surface-muted) text-(--color-text-tertiary)',
                        ].join(' ')}
                      >
                        {report.status}
                      </span>
                      <span className="text-xs font-semibold text-(--color-text)">
                        {report.reporter_email || 'Deleted / unknown user'}
                      </span>
                      <span className="text-[11px] text-(--color-text-tertiary) font-mono-tabular">
                        {formatAdminDate(report.created_at)}
                      </span>
                    </div>

                    <p className="text-xs text-(--color-text) leading-relaxed">{report.reason}</p>

                    <div className="text-[11px] text-(--color-text-secondary) flex flex-wrap gap-3">
                      {report.target_job_id && (
                        <span>
                          Job: <span className="font-mono-tabular">{report.target_job_id}</span>
                          {report.target_job_preview ? ` (“${report.target_job_preview}”)` : ''}
                        </span>
                      )}
                      {report.target_voice_id && (
                        <span>
                          Voice: <span className="font-mono-tabular">{report.target_voice_id}</span>
                          {report.target_voice_name ? ` (${report.target_voice_name})` : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {report.status !== 'reviewed' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleReportAction(report.id, 'reviewed')}
                        className="rounded-full bg-(--color-success) text-white px-3 py-1.5 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                      >
                        <Check className="w-3 h-3" />
                        <span>Reviewed</span>
                      </button>
                    )}
                    {report.status !== 'dismissed' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleReportAction(report.id, 'dismissed')}
                        className="voicey-glass-pill rounded-full px-3 py-1.5 text-[11px] font-medium text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer disabled:opacity-45"
                      >
                        Dismiss
                      </button>
                    )}
                    {report.status !== 'open' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleReportAction(report.id, 'open')}
                        className="voicey-glass-pill rounded-full px-3 py-1.5 text-[11px] font-medium text-(--color-warning) cursor-pointer disabled:opacity-45"
                      >
                        Reopen
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Immutable Audit Log */}
      <section className="voicey-glass-card rounded-[22px] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-(--color-system-blue)" />
          <h3 className="text-sm font-semibold text-(--color-text)">
            Immutable Admin Audit Log ({auditLogs.length})
          </h3>
        </div>

        {auditLogs.length === 0 ? (
          <div className="voicey-glass-inner rounded-2xl px-4 py-6 text-center text-xs text-(--color-text-secondary)">
            No audit events recorded yet.
          </div>
        ) : (
          <div className="space-y-2 max-h-105 overflow-y-auto">
            {auditLogs.map((log) => (
              <details key={log.id} className="voicey-glass-inner rounded-[14px] px-4 py-2.5 text-xs">
                <summary className="cursor-pointer flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="voicey-glass-pill rounded-full px-2.5 py-0.5 text-[10px] font-mono-tabular font-semibold text-(--color-system-blue)">
                      {log.action}
                    </span>
                    <span className="font-medium text-(--color-text) truncate">
                      {log.actor_email}
                    </span>
                    {log.target_user_id && (
                      <span className="text-[11px] text-(--color-text-tertiary) font-mono-tabular truncate">
                        → {log.target_user_id}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-(--color-text-tertiary) font-mono-tabular">
                    {formatAdminDate(log.created_at)}
                  </span>
                </summary>
                <pre className="mt-2.5 p-3 rounded-[10px] bg-(--color-surface-muted) text-[11px] font-mono-tabular text-(--color-text-secondary) overflow-x-auto">
                  {JSON.stringify(log.details, null, 2)}
                </pre>
              </details>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
