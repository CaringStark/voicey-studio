import React, { useEffect, useState } from 'react';
import { Loader2, MailWarning, RefreshCw } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { BottomNav } from './BottomNav';
import { Header } from './Header';
import { GeneratePage } from '../../pages/GeneratePage';
import { VoicesPage } from '../../pages/VoicesPage';
import { HistoryPage } from '../../pages/HistoryPage';
import { ModelsPage } from '../../pages/ModelsPage';
import { BenchmarkPage } from '../../pages/BenchmarkPage';
import { SettingsPage } from '../../pages/SettingsPage';
import { useAppStore } from '../../stores/useAppStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useBillingStore } from '../../stores/useBillingStore';
import { useToastStore } from '../../stores/useToastStore';
import { TopUpModal } from '../billing/TopUpModal';
import { StudioTour } from '../tour/StudioTour';
import { TawkTo } from '../web/TawkTo';
import { useIsLocalEngine } from '../../stores/useRuntimeStore';
import { useSeo } from '../../hooks/useSeo';
import { IS_DESKTOP_TARGET, IS_DEV_MODE } from '../../config/runtime';
import { DEFAULT_VERIFIED_SIGNUP_BONUS } from '../../../../shared';

const PAGE_META: Record<string, { title: string; subtitle: string; seoTitle: string }> = {
  generate:  { title: 'Synthesize', subtitle: 'Turn your script into natural studio speech.', seoTitle: 'Synthesize — Voicey Studio' },
  voices:    { title: 'Voices',     subtitle: 'Browse and manage your voice library.', seoTitle: 'Voices — Voicey Studio' },
  history:   { title: 'History',    subtitle: 'Replay and export your previous generations.', seoTitle: 'History — Voicey Studio' },
  models:    { title: 'Models',     subtitle: 'View available engines and status.', seoTitle: 'Models — Voicey Studio' },
  benchmark: { title: 'Benchmark',  subtitle: 'Measure generation speed and resource usage.', seoTitle: 'Benchmark — Voicey Studio' },
  settings:  { title: 'Settings',   subtitle: 'Configure Voicey to match your workflow.', seoTitle: 'Settings — Voicey Studio' },
};

export const StudioShell: React.FC = () => {
  const isLocalEngine = useIsLocalEngine();
  const { activeTab, fetchHealth, initAppData } = useAppStore();
  const { user, resendVerification, refreshUser, isSubmitting } = useAuthStore();
  const { showToast } = useToastStore();
  const [cooldownSec, setCooldownSec] = useState(0);
  const [isConfirmingReturn, setIsConfirmingReturn] = useState(() => {
    if (IS_DESKTOP_TARGET || typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('topup') === 'return' && Boolean(params.get('payment_id'));
  });
  const { title, subtitle, seoTitle } = PAGE_META[activeTab] ?? PAGE_META['generate']!;

  useSeo({
    title: seoTitle,
    description: 'Voicey Studio: synthesize studio speech, clone voices, and manage your audio library.',
    noindex: true,
  });

  useEffect(() => {
    if (!isLocalEngine) {
      void fetchHealth();
      void initAppData();
    }
  }, [isLocalEngine, fetchHealth, initAppData]);

  // Handle redirect return from Squad / Bachs.io hosted checkout (?topup=return&payment_id=...)
  useEffect(() => {
    if (IS_DESKTOP_TARGET || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const topupState = params.get('topup');
    const paymentId = params.get('payment_id');
    if (!topupState) return;

    window.history.replaceState({}, '', window.location.pathname);

    if (topupState === 'cancelled') {
      useBillingStore.setState({
        activePayment: null,
        modalStep: 'pack',
        modalNotice: {
          type: 'info',
          message: 'Checkout was cancelled. No payment was charged.',
        },
        isTopUpOpen: true,
      });
      showToast({
        type: 'info',
        title: 'Checkout Cancelled',
        message: 'No payment was charged. You can choose another pack or gateway.',
      });
      return;
    }

    if (topupState === 'return' && paymentId) {
      void useBillingStore
        .getState()
        .syncPayment(paymentId, true)
        .then((res) => {
          if (res.payment.status === 'pending') {
            useBillingStore.setState({ activePayment: res.payment, isTopUpOpen: true });
          } else if (res.payment.status === 'succeeded' && !res.verified_just_now) {
            showToast({
              type: 'success',
              title: 'Credits Verified',
              message: `${res.payment.package_name} confirmed. Balance: ${res.character_balance.toLocaleString()} credits.`,
            });
          } else if (res.payment.status === 'failed' || res.payment.status === 'expired') {
            useBillingStore.setState({ isTopUpOpen: true });
          }
        })
        .catch(() => {
          useBillingStore.setState({
            activePayment: null,
            modalStep: 'pack',
            modalNotice: {
              type: 'error',
              message: 'Unable to confirm that checkout automatically. Please verify in Settings or retry.',
            },
            isTopUpOpen: true,
          });
        })
        .finally(() => {
          setIsConfirmingReturn(false);
        });
    }
  }, [showToast]);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSec]);

  const handleResend = async () => {
    try {
      await resendVerification();
      setCooldownSec(60);
    } catch {
      // Toast already surfaced by useAuthStore
    }
  };

  const renderPage = () => {
    switch (activeTab) {
      case 'generate':  return <GeneratePage />;
      case 'voices':    return <VoicesPage />;
      case 'history':   return <HistoryPage />;
      case 'models':    return <ModelsPage />;
      case 'benchmark': return isLocalEngine && IS_DEV_MODE ? <BenchmarkPage /> : <GeneratePage />;
      case 'settings':  return <SettingsPage />;
      default:          return <GeneratePage />;
    }
  };

  return (
    <div className="voicey-atmosphere flex h-screen h-dvh w-screen overflow-hidden text-(--color-text) md:p-3 md:gap-3">
      <Sidebar />

      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0 md:gap-3">
        <Header title={title} subtitle={subtitle} />

        {!isLocalEngine && user && !user.email_verified && (
          <div
            role="status"
            className="mx-3 mt-2 md:mx-0 md:mt-0 rounded-[14px] px-4 py-2.5 border border-(--color-warning)/35 bg-(--color-warning-soft) flex flex-wrap items-center justify-between gap-2 text-xs shrink-0"
          >
            <div className="flex items-center gap-2 text-(--color-text)">
              <MailWarning className="w-4 h-4 text-(--color-warning) shrink-0" />
              <span>
                Verify <strong className="font-semibold">{user.email}</strong> to unlock{' '}
                <span className="font-mono-tabular font-semibold">
                  {DEFAULT_VERIFIED_SIGNUP_BONUS.toLocaleString()}
                </span>{' '}
                free starter credits and cloud generation.
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isSubmitting || cooldownSec > 0}
                onClick={handleResend}
                className="voicey-glass-pill rounded-full px-3 py-1 font-medium text-(--color-text) inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${isSubmitting ? 'animate-spin' : ''}`} />
                <span>{cooldownSec > 0 ? `Resend (${cooldownSec}s)` : 'Resend Link'}</span>
              </button>
              <button
                type="button"
                onClick={() => void refreshUser()}
                className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-3 py-1 text-xs font-semibold cursor-pointer"
              >
                I Verified
              </button>
            </div>
          </div>
        )}

        <main
          className="relative z-10 flex-1 min-h-0 overflow-y-auto pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-0 md:rounded-[20px] md:voicey-glass-card"
          role="main"
        >
          {renderPage()}
        </main>
      </div>

      <BottomNav />
      {!isLocalEngine && <TopUpModal />}
      <StudioTour />
      <TawkTo />
      {!isLocalEngine && isConfirmingReturn && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 voicey-dialog-scrim flex items-center justify-center p-4"
        >
          <div className="voicey-dialog-surface rounded-[22px] px-6 py-5 flex items-center gap-3.5 text-sm text-(--color-text)">
            <Loader2 className="w-5 h-5 animate-spin text-(--color-system-blue) shrink-0" />
            <div>
              <div className="font-semibold">Confirming payment…</div>
              <div className="text-xs text-(--color-text-secondary)">
                Verifying your transaction with the payment gateway.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
