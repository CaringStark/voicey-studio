import React, { useState } from 'react';
import { Check, Copy, Loader2, Plus, Ticket } from 'lucide-react';
import type { CreatePromoCodeRequest, PromoCodeRecord } from '../../../../../shared';
import { formatAdminDate } from './adminFormat';
import { AdminEmpty, AdminPageHeader, AdminPanel, adminField, adminLabel } from './AdminKit';

interface AdminPromoTabProps {
  promoCodes: PromoCodeRecord[];
  onCreatePromoCode: (payload: CreatePromoCodeRequest) => Promise<void>;
  onTogglePromoCode: (promoId: string, isActive: boolean) => Promise<void>;
}

export const AdminPromoTab: React.FC<AdminPromoTabProps> = ({
  promoCodes,
  onCreatePromoCode,
  onTogglePromoCode,
}) => {
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [promoBonusStr, setPromoBonusStr] = useState('5000');
  const [promoMaxUsesStr, setPromoMaxUsesStr] = useState('25');
  const [promoExpiresDaysStr, setPromoExpiresDaysStr] = useState('30');
  const [promoNote, setPromoNote] = useState('');
  const [creatingPromo, setCreatingPromo] = useState(false);
  const [togglingPromoId, setTogglingPromoId] = useState<string | null>(null);
  const [copiedPromoCode, setCopiedPromoCode] = useState<string | null>(null);
  const [renderNowIso] = useState(() => new Date().toISOString());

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

  const activeCount = promoCodes.filter((promo) => promo.is_active).length;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Growth"
        title="Promo codes"
        description="Create and manage voucher codes that grant bonus characters on redemption."
        actions={
          <button
            type="button"
            onClick={handleGenerateRandomCode}
            className="voicey-glass-pill voicey-pressable voicey-focus-ring h-9 rounded-full px-3.5 text-xs font-semibold text-(--color-system-blue) cursor-pointer"
          >
            Generate random code
          </button>
        }
      />

      <AdminPanel
        title="Create voucher"
        description="Codes are uppercase and can be limited by redemption count and expiry."
        icon={Plus}
      >
        <form
          onSubmit={(e) => void handleCreatePromo(e)}
          className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-12"
        >
          <label className="space-y-1 lg:col-span-3">
            <span className={adminLabel}>Code</span>
            <input
              type="text"
              required
              maxLength={32}
              value={promoCodeInput}
              onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
              placeholder="e.g. BETA5K"
              className={`${adminField} font-mono-tabular uppercase`}
            />
          </label>

          <label className="space-y-1 lg:col-span-2">
            <span className={adminLabel}>Bonus credits</span>
            <input
              type="number"
              required
              min={100}
              max={500000}
              value={promoBonusStr}
              onChange={(e) => setPromoBonusStr(e.target.value)}
              className={`${adminField} font-mono-tabular`}
            />
          </label>

          <label className="space-y-1 lg:col-span-2">
            <span className={adminLabel}>Max uses</span>
            <input
              type="number"
              min={1}
              max={100000}
              value={promoMaxUsesStr}
              onChange={(e) => setPromoMaxUsesStr(e.target.value)}
              placeholder="Unlimited"
              className={`${adminField} font-mono-tabular`}
            />
          </label>

          <label className="space-y-1 lg:col-span-2">
            <span className={adminLabel}>Expires (days)</span>
            <input
              type="number"
              min={1}
              max={365}
              value={promoExpiresDaysStr}
              onChange={(e) => setPromoExpiresDaysStr(e.target.value)}
              placeholder="Never"
              className={`${adminField} font-mono-tabular`}
            />
          </label>

          <label className="space-y-1 lg:col-span-2">
            <span className={adminLabel}>Note</span>
            <input
              type="text"
              maxLength={160}
              value={promoNote}
              onChange={(e) => setPromoNote(e.target.value)}
              placeholder="Beta testers"
              className={adminField}
            />
          </label>

          <button
            type="submit"
            disabled={creatingPromo || !promoCodeInput.trim()}
            className="voicey-btn-accent voicey-pressable voicey-focus-ring h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold inline-flex disabled:opacity-45 lg:col-span-1"
            title="Create promo code"
          >
            {creatingPromo ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span className="lg:hidden">Create</span>
          </button>
        </form>
      </AdminPanel>

      <AdminPanel
        title={`Voucher codes (${promoCodes.length})`}
        description={`${activeCount} active · ${promoCodes.length - activeCount} paused or exhausted`}
        icon={Ticket}
      >
        {promoCodes.length === 0 ? (
          <AdminEmpty
            icon={Ticket}
            title="No promo codes created yet"
            hint="Create your first voucher above; it becomes redeemable immediately."
          />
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
                  className="rounded-xl border border-(--color-border)/70 bg-(--color-card-2)/60 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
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
                              ? 'Limit hit'
                              : 'Active'}
                      </span>
                    </div>

                    <div className="font-mono-tabular text-[11px] text-(--color-text-secondary) flex flex-wrap gap-2.5">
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
      </AdminPanel>
    </div>
  );
};
