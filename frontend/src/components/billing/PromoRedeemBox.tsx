import React, { useState } from 'react';
import { Loader2, Ticket } from 'lucide-react';
import { apiService } from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { useBillingStore } from '../../stores/useBillingStore';
import { useToastStore } from '../../stores/useToastStore';

interface PromoRedeemBoxProps {
  compact?: boolean;
  onSuccess?: (result: { code: string; bonus_chars: number; character_balance: number }) => void;
}

export const PromoRedeemBox: React.FC<PromoRedeemBoxProps> = ({
  compact = false,
  onSuccess,
}) => {
  const { user } = useAuthStore();
  const loadBillingHistory = useBillingStore((s) => s.loadBillingHistory);
  const { showToast } = useToastStore();

  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned || submitting) return;

    setSubmitting(true);
    setStatusMessage(null);
    try {
      const res = await apiService.redeemPromoCode(cleaned);
      useAuthStore.setState((auth) => ({
        user: auth.user ? { ...auth.user, character_balance: res.character_balance } : null,
      }));
      void loadBillingHistory();
      setCode('');
      setStatusMessage({
        type: 'success',
        text: `Applied ${res.code}: +${res.bonus_chars.toLocaleString()} credits added.`,
      });
      showToast({
        type: 'success',
        title: 'Promo Code Redeemed',
        message: `+${res.bonus_chars.toLocaleString()} credits unlocked (${res.code}).`,
      });
      onSuccess?.({
        code: res.code,
        bonus_chars: res.bonus_chars,
        character_balance: res.character_balance,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to redeem promo code.';
      setStatusMessage({ type: 'error', text: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={compact ? 'space-y-2' : 'space-y-2.5 pt-2 border-t border-(--color-border)/50'}>
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 min-w-0">
          <Ticket className="w-3.5 h-3.5 text-(--color-text-tertiary) absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Enter promo code (e.g. BETA5K)"
            maxLength={32}
            disabled={submitting || !user?.email_verified}
            aria-label="Promo or invite code"
            className="w-full rounded-xl border border-(--color-border) bg-(--color-surface-muted)/45 pl-9 pr-3 py-2 text-xs font-mono-tabular uppercase text-(--color-text) placeholder:normal-case placeholder:font-sans placeholder:text-(--color-text-tertiary) focus:border-(--color-system-blue) focus:outline-none disabled:opacity-50"
          />
        </div>
        <button
          type="submit"
          disabled={!code.trim() || submitting || !user?.email_verified}
          className="voicey-glass-pill rounded-full px-4 py-2 text-xs font-medium text-(--color-system-blue) hover:opacity-90 disabled:opacity-45 inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer active:scale-95 transition-all"
        >
          {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>{submitting ? 'Applying…' : 'Redeem Code'}</span>
        </button>
      </form>

      {statusMessage && (
        <p
          role={statusMessage.type === 'error' ? 'alert' : 'status'}
          className={`text-[11px] font-medium ${
            statusMessage.type === 'error' ? 'text-(--color-danger)' : 'text-(--color-success)'
          }`}
        >
          {statusMessage.text}
        </p>
      )}
    </div>
  );
};
