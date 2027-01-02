import React, { useEffect, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Landmark,
  Loader2,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  CREDIT_PACKAGES,
  PAYMENT_GATEWAY_CATALOG,
  SUBSCRIPTION_PLANS,
  TOPUP_PACKAGES,
  formatPackPrice,
  type BillingItemKind,
  type PaymentGatewayId,
  type PaymentGatewayInfo,
  type PlanInterval,
  type SupportedCurrency,
} from '../../../../shared';
import { useAuthStore } from '../../stores/useAuthStore';
import { useBillingStore } from '../../stores/useBillingStore';
import { useToastStore } from '../../stores/useToastStore';
import { SwipeableDialog } from '../common/SwipeableDialog';
import { SegmentedPill } from '../web/SegmentedPill';
import { PromoRedeemBox } from './PromoRedeemBox';
import { IS_DESKTOP_TARGET } from '../../config/runtime';

const CURRENCY_OPTIONS = [
  { value: 'NGN' as const, label: 'NGN (₦)' },
  { value: 'USD' as const, label: 'USD ($)' },
];

const CreditCountUp: React.FC<{ value: number }> = ({ value }) => {
  const reduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(reduceMotion ? value : 0);

  useEffect(() => {
    if (reduceMotion) return undefined;
    const controls = animate(0, value, {
      duration: 0.7,
      ease: [0.23, 1, 0.32, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [value, reduceMotion]);

  return <>{display.toLocaleString()}</>;
};

function pickDefaultGatewayForCurrency(
  currency: SupportedCurrency,
  gateways: readonly PaymentGatewayInfo[]
): PaymentGatewayId {
  if (currency === 'USD') {
    const bachs = gateways.find(
      (g) => g.id === 'bachs' && g.enabled && g.configured && g.currencies.includes('USD')
    );
    if (bachs) return bachs.id;
  }

  const squad = gateways.find(
    (g) => g.id === 'squad' && g.enabled && g.configured && g.currencies.includes(currency)
  );
  if (squad) return squad.id;

  const valid = gateways.find(
    (g) => g.enabled && g.configured && g.currencies.includes(currency)
  );
  return valid?.id ?? (currency === 'USD' ? 'bachs' : 'squad');
}

export const TopUpModal: React.FC = () => {
  const isTopUpOpen = useBillingStore((s) => s.isTopUpOpen);
  const preselectedPackId = useBillingStore((s) => s.preselectedPackId);
  const isCreatingCheckout = useBillingStore((s) => s.isCreatingCheckout);
  const closeTopUp = useBillingStore((s) => s.closeTopUp);

  return (
    <SwipeableDialog
      isOpen={isTopUpOpen}
      onClose={closeTopUp}
      disableClose={isCreatingCheckout}
      maxWidthClass="max-w-xl"
      panelClassName="voicey-dialog-surface rounded-t-3xl sm:rounded-3xl px-4 sm:px-6 pt-4 sm:pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6 space-y-3.5 sm:space-y-5"
      ariaLabelledBy="topup-modal-title"
    >
      {isTopUpOpen ? <TopUpModalContent key={preselectedPackId} /> : null}
    </SwipeableDialog>
  );
};

const TopUpModalContent: React.FC = () => {
  const { user } = useAuthStore();
  const { showToast } = useToastStore();
  const {
    modalStep,
    modalNotice,
    preselectedPackId,
    catalog,
    activePayment,
    activeSandboxMode,
    isLoadingCatalog,
    isCreatingCheckout,
    isVerifyingPayment,
    closeTopUp,
    setModalStep,
    setModalNotice,
    clearActivePayment,
    loadCatalog,
    startCheckout,
    syncPayment,
  } = useBillingStore();

  const [currency, setCurrency] = useState<SupportedCurrency>('NGN');
  const [billingTab, setBillingTab] = useState<BillingItemKind>(() =>
    preselectedPackId?.startsWith('topup_') ? 'topup' : 'plan'
  );
  const [planInterval, setPlanInterval] = useState<PlanInterval>(() =>
    preselectedPackId?.endsWith('_quarterly') ? 'quarterly' : 'monthly'
  );
  const [selectedPackId, setSelectedPackId] = useState<string>(
    preselectedPackId || 'creator_monthly'
  );
  const [selectedGateway, setSelectedGateway] = useState<PaymentGatewayId>('squad');
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);
  const promoSectionRef = useRef<HTMLDivElement | null>(null);

  const packages = catalog?.packages ?? CREDIT_PACKAGES;
  const planItems = catalog?.plans ?? SUBSCRIPTION_PLANS;
  const topupItems = catalog?.topups ?? TOPUP_PACKAGES;
  const visibleItems =
    billingTab === 'plan'
      ? planItems.filter((p) => p.interval === planInterval)
      : topupItems;
  const gateways: PaymentGatewayInfo[] =
    catalog?.gateways ??
    PAYMENT_GATEWAY_CATALOG.map((meta) => ({
      ...meta,
      enabled: meta.id !== 'nexapay',
      configured: meta.id !== 'nexapay',
    }));

  const effectivePackId = visibleItems.some((p) => p.id === selectedPackId)
    ? selectedPackId
    : visibleItems[0]?.id ?? packages[0]!.id;

  const selectedGatewayObj = gateways.find((g) => g.id === selectedGateway);
  const effectiveGateway: PaymentGatewayId =
    selectedGatewayObj &&
    selectedGatewayObj.enabled &&
    selectedGatewayObj.configured &&
    selectedGatewayObj.currencies.includes(currency)
      ? selectedGatewayObj.id
      : pickDefaultGatewayForCurrency(currency, gateways);

  const activePackage = packages.find((p) => p.id === effectivePackId) ?? packages[1] ?? packages[0]!;
  const activeGatewayObj = gateways.find((g) => g.id === effectiveGateway);
  const canLaunchCheckout =
    Boolean(user?.email_verified) &&
    Boolean(activeGatewayObj?.enabled && activeGatewayObj?.configured) &&
    Boolean(activeGatewayObj?.currencies.includes(currency)) &&
    !isCreatingCheckout;

  const currentView: 'pack' | 'gateway' | 'summary' | 'succeeded' = activePayment
    ? activePayment.status === 'succeeded'
      ? 'succeeded'
      : 'summary'
    : modalStep;

  // Reset redirecting state if user navigates back via browser bfcache
  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setIsRedirecting(false);
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  // Fetch live gateway readiness when modal mounts
  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  // Gentle verification polling + instant tab-focus re-check while checkout is pending
  useEffect(() => {
    if (!activePayment || activePayment.status !== 'pending') return;

    const paymentId = activePayment.id;
    const pollId = window.setInterval(() => {
      void syncPayment(paymentId, true).catch(() => {});
    }, 6000);

    const handleFocusOrVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncPayment(paymentId, true).catch(() => {});
      }
    };

    window.addEventListener('focus', handleFocusOrVisibility);
    document.addEventListener('visibilitychange', handleFocusOrVisibility);

    return () => {
      window.clearInterval(pollId);
      window.removeEventListener('focus', handleFocusOrVisibility);
      document.removeEventListener('visibilitychange', handleFocusOrVisibility);
    };
  }, [activePayment, syncPayment]);

  const handleCurrencySwitch = (nextCurrency: SupportedCurrency) => {
    setCurrency(nextCurrency);
    setSelectedGateway(pickDefaultGatewayForCurrency(nextCurrency, gateways));
    setModalNotice(null);
  };

  const handleProceedToGateway = () => {
    setModalNotice(null);
    setModalStep('gateway');
  };

  const handleCreateCheckoutSummary = async () => {
    setModalNotice(null);
    if (!user?.email_verified) {
      setModalNotice({
        type: 'error',
        message: 'Verify your email address first before purchasing credits.',
      });
      return;
    }

    try {
      await startCheckout({
        package_id: activePackage.id,
        gateway: effectiveGateway,
        currency,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to prepare checkout summary.';
      setModalNotice({ type: 'error', message: msg });
      showToast({
        type: 'error',
        title: 'Checkout Initialization Failed',
        message: msg,
      });
    }
  };

  const handleProceedRedirect = () => {
    if (!activePayment?.checkout_url || isRedirecting) return;
    setModalNotice(null);

    if (IS_DESKTOP_TARGET) {
      window.open(activePayment.checkout_url, '_blank', 'noopener,noreferrer');
      showToast({
        type: 'info',
        title: 'Checkout Opened in Browser',
        message: 'Complete payment in your browser, then return here to sync your credits.',
      });
      return;
    }

    setIsRedirecting(true);
    // Redirect in the exact same browser tab so gateway return brings the user right back here
    window.location.assign(activePayment.checkout_url);
  };

  const handleManualVerify = async () => {
    if (!activePayment) return;
    setModalNotice(null);
    try {
      const res = await syncPayment(activePayment.id, true);
      if (res.payment.status === 'pending') {
        showToast({
          type: 'info',
          title: 'Awaiting Confirmation',
          message: 'Payment is not completed yet. Click Proceed to finish payment.',
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not check payment status.';
      setModalNotice({ type: 'error', message: msg });
    }
  };

  const handleCopyAccount = async (accountNumber: string) => {
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopiedAccount(true);
      window.setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      showToast({ type: 'info', title: 'Account Number', message: accountNumber });
    }
  };

  const isLocalHttpBachs =
    activePayment?.gateway === 'bachs' &&
    typeof window !== 'undefined' &&
    window.location.protocol !== 'https:';

  return (
    <div className="space-y-3.5 sm:space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-(--color-border)/50 pb-3 sm:pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-(--color-primary-soft) border border-(--color-system-blue)/35 text-(--color-system-blue) flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 id="topup-modal-title" className="text-base sm:text-lg font-semibold text-(--color-text)">
                Plans &amp; Credits
              </h3>
              <p className="text-xs text-(--color-text-secondary) mt-0.5">
                Prepaid plans with 2× rollover, or never-expiring top-ups
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeTopUp}
            disabled={isCreatingCheckout || isRedirecting}
            aria-label="Close top-up modal"
            className="voicey-glass-pill w-9 h-9 rounded-full flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer disabled:opacity-45 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean Step Indicator */}
        {currentView !== 'succeeded' && (
          <div
            className="flex items-center gap-1.5 text-[11px] font-medium"
            aria-label="Checkout progress"
            role="list"
          >
            {(
              [
                { id: 'pack', label: 'Choose Option' },
                { id: 'gateway', label: 'Payment Method' },
                { id: 'summary', label: 'Summary' },
              ] as const
            ).map((item, idx) => {
              const currentIdx =
                currentView === 'pack' ? 0 : currentView === 'gateway' ? 1 : 2;
              const active = currentView === item.id;
              const done = idx < currentIdx;
              return (
                <React.Fragment key={item.id}>
                  <span
                    role="listitem"
                    aria-current={active ? 'step' : undefined}
                    className={[
                      'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-colors',
                      active
                        ? 'voicey-segment-active text-(--color-text)'
                        : done
                          ? 'text-(--color-text-secondary)'
                          : 'text-(--color-text-tertiary)',
                    ].join(' ')}
                  >
                    <span
                      className={[
                        'flex h-4 w-4 items-center justify-center rounded-full font-mono-tabular text-[9px] font-semibold',
                        active
                          ? 'bg-(--color-system-blue) text-white'
                          : done
                            ? 'bg-(--color-success-soft) text-(--color-success)'
                            : 'bg-(--seg-track-bg) text-(--color-text-tertiary)',
                      ].join(' ')}
                    >
                      {done ? <Check className="h-2.5 w-2.5" /> : idx + 1}
                    </span>
                    <span className="hidden sm:inline">{item.label}</span>
                  </span>
                  {idx < 2 && (
                    <span
                      aria-hidden="true"
                      className={[
                        'h-px w-4 transition-colors sm:w-6',
                        done ? 'bg-(--color-system-blue)/50' : 'bg-(--color-border-strong)',
                      ].join(' ')}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        )}

        {/* Inline Notice / Error Banner */}
        {modalNotice && (
          <div
            role="alert"
            className={[
              'rounded-[14px] px-3.5 py-2.5 border text-xs flex items-start gap-2',
              modalNotice.type === 'error'
                ? 'border-(--color-danger)/40 bg-(--color-danger-soft) text-(--color-danger)'
                : modalNotice.type === 'success'
                  ? 'border-(--color-success)/40 bg-(--color-success-soft) text-(--color-success)'
                  : 'border-(--color-system-blue)/35 bg-(--color-primary-soft) text-(--color-text)',
            ].join(' ')}
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{modalNotice.message}</span>
          </div>
        )}

        <m.div
          key={currentView}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          className="space-y-4"
        >
        {/* VIEW 1: Select Credit Pack & Currency */}
        {currentView === 'pack' && (
          <div className="space-y-3 sm:space-y-4">
            {user && !user.email_verified && (
              <div className="rounded-[14px] px-3.5 py-2.5 border border-(--color-warning)/40 bg-(--color-warning-soft) text-xs text-(--color-text) flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-(--color-warning) shrink-0" />
                <span>Verify your email address first to unlock free starter credits and billing.</span>
              </div>
            )}

            {user?.subscription?.status === 'active' && (
              <div className="rounded-[14px] px-3.5 py-2.5 border border-(--color-system-blue)/35 bg-(--color-primary-soft) text-xs text-(--color-text) flex flex-wrap items-center justify-between gap-2">
                <div>
                  <strong className="font-semibold">{user.subscription.plan_name}</strong>{' '}
                  <span className="text-(--color-text-secondary)">
                    active · ends{' '}
                    {new Date(user.subscription.current_period_end).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </span>
                </div>
                <span className="font-mono-tabular text-[11px] text-(--color-system-blue) font-semibold">
                  {(user.plan_credits ?? 0).toLocaleString()} plan cr left
                  {user.subscription.grants_remaining > 0 && user.subscription.next_credit_grant_at
                    ? ` · next drop ${new Date(user.subscription.next_credit_grant_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
                    : ''}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <SegmentedPill
                ariaLabel="Billing option type"
                layoutId="topup-kind-pill"
                value={billingTab}
                onChange={(nextTab) => {
                  setBillingTab(nextTab);
                  setModalNotice(null);
                  if (nextTab === 'plan') {
                    const match = planItems.find((p) => p.interval === planInterval);
                    if (match) setSelectedPackId(match.id);
                  } else if (topupItems[1] || topupItems[0]) {
                    setSelectedPackId((topupItems[1] ?? topupItems[0])!.id);
                  }
                }}
                options={[
                  { value: 'plan' as const, label: 'Plans' },
                  { value: 'topup' as const, label: 'Top-Up Packs' },
                ]}
              />
              <SegmentedPill
                ariaLabel="Select billing currency"
                layoutId="topup-currency-pill"
                value={currency}
                onChange={handleCurrencySwitch}
                options={CURRENCY_OPTIONS}
              />
            </div>

            {billingTab === 'plan' && (
              <div className="flex items-center justify-start">
                <SegmentedPill
                  ariaLabel="Plan duration"
                  layoutId="topup-interval-pill"
                  value={planInterval}
                  onChange={(nextInterval) => {
                    setPlanInterval(nextInterval);
                    setModalNotice(null);
                    const tier = activePackage.planTier ?? 'creator';
                    const matched = planItems.find(
                      (p) => p.interval === nextInterval && p.planTier === tier
                    );
                    if (matched) setSelectedPackId(matched.id);
                  }}
                  options={[
                    { value: 'monthly' as const, label: '1 Month' },
                    { value: 'quarterly' as const, label: '3 Months · Save 15%' },
                  ]}
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {visibleItems.map((pkg) => {
                const selected = pkg.id === activePackage.id;
                const price = formatPackPrice(pkg, currency);
                const isPlan = pkg.kind === 'plan';
                const isQuarterly = pkg.interval === 'quarterly';

                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => {
                      setSelectedPackId(pkg.id);
                      setModalNotice(null);
                    }}
                    aria-pressed={selected}
                    className={[
                      'relative rounded-[18px] p-3.5 sm:p-4 text-left flex flex-col justify-between gap-2.5 sm:gap-3 transition-all cursor-pointer voicey-focus-ring voicey-hover-lift',
                      selected
                        ? 'voicey-glass-featured ring-1 ring-(--color-system-blue)/60'
                        : 'voicey-glass-inner hover:opacity-95',
                    ].join(' ')}
                  >
                    {selected && (
                      <m.span
                        layoutId="topup-pack-ring"
                        transition={{ type: 'spring', bounce: 0, duration: 0.26 }}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-[18px] ring-1 ring-(--color-system-blue)/60"
                      />
                    )}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-(--color-text)">
                          {isPlan
                            ? pkg.planTier === 'pro_studio'
                              ? 'Pro Studio'
                              : 'Creator'
                            : pkg.name}
                        </span>
                        {isPlan && pkg.savingsBadge ? (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-(--color-success-soft) text-(--color-success)">
                            {pkg.savingsBadge}
                          </span>
                        ) : pkg.neverExpires ? (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-(--color-success-soft) text-(--color-success)">
                            Never expires
                          </span>
                        ) : pkg.popular ? (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-(--color-system-blue)/20 border border-(--color-system-blue)/35 text-(--color-system-blue)">
                            Popular
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-xl font-semibold font-mono-tabular text-(--color-text)">
                          {price}
                        </span>
                        <span className="text-[11px] text-(--color-text-tertiary)">
                          {isPlan ? (isQuarterly ? '/ 90 days' : '/ 30 days') : 'one-time'}
                        </span>
                      </div>
                      <p className="text-[11px] text-(--color-text-secondary) leading-snug">
                        {pkg.tagline}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-(--color-border)/50 flex items-center justify-between text-[11px] font-mono-tabular">
                      <span className="text-(--color-system-blue) font-semibold">
                        {isPlan
                          ? `${(pkg.monthlyAllowance ?? pkg.characters).toLocaleString()} cr/mo`
                          : `${pkg.characters.toLocaleString()} credits`}
                      </span>
                      <span className="text-(--color-text-tertiary)">
                        {isPlan
                          ? isQuarterly
                            ? '3 monthly drops'
                            : '2× rollover'
                          : `~${pkg.estimatedMinutes}m`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <p className="text-[11px] text-(--color-text-secondary) text-center">
              Plan credits spend first and roll over up to 2× on renewal. Top-Up credits never expire.
            </p>

            <div className="pt-3 border-t border-(--color-border)/50 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-(--color-text-secondary)">
                Selected:{' '}
                <strong className="text-(--color-text)">{activePackage.name}</strong> ·{' '}
                <strong className="font-mono-tabular text-(--color-system-blue)">
                  {formatPackPrice(activePackage, currency)}
                </strong>
              </div>

              <button
                type="button"
                disabled={Boolean(user && !user.email_verified)}
                onClick={handleProceedToGateway}
                className="w-full sm:w-auto justify-center voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-5 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
              >
                <span>
                  {user?.subscription?.status === 'active' &&
                  activePackage.kind === 'plan' &&
                  activePackage.planTier === user.subscription.plan_tier
                    ? 'Extend Plan'
                    : 'Choose Payment Method'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div ref={promoSectionRef} className="pt-2 border-t border-(--color-border)/50">
              <button
                type="button"
                aria-expanded={promoOpen}
                onClick={() => {
                  const next = !promoOpen;
                  setPromoOpen(next);
                  if (next) {
                    window.requestAnimationFrame(() => {
                      promoSectionRef.current?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'end',
                      });
                    });
                  }
                }}
                className="cursor-pointer text-xs font-medium text-(--color-system-blue) hover:underline select-none"
              >
                {promoOpen ? 'Hide promo code' : 'Have a promo or beta invite code?'}
              </button>
              {promoOpen && (
                <div className="pt-2.5">
                  <PromoRedeemBox compact />
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 2: Select Payment Gateway */}
        {currentView === 'gateway' && (
          <div className="space-y-4">
            <div className="voicey-glass-inner rounded-[14px] px-4 py-3 flex items-center justify-between gap-3 text-xs">
              <div>
                <span className="font-semibold text-(--color-text)">{activePackage.name}</span>
                <span className="text-(--color-text-secondary) ml-2 font-mono-tabular">
                  {activePackage.characters.toLocaleString()} credits · {formatPackPrice(activePackage, currency)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalNotice(null);
                  setModalStep('pack');
                }}
                className="text-xs font-medium text-(--color-system-blue) hover:underline cursor-pointer shrink-0"
              >
                Change
              </button>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-(--color-text-secondary)">
                  Select Payment Gateway ({currency})
                </span>
                {isLoadingCatalog && (
                  <span className="text-[11px] text-(--color-text-tertiary) inline-flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Checking gateways…
                  </span>
                )}
              </div>

              <div className="space-y-2.5">
                {gateways
                  .filter((gw) => gw.enabled)
                  .map((gw) => {
                    const supportsCurrency = gw.currencies.includes(currency);
                    const available = gw.configured && supportsCurrency;
                    const isSelected = effectiveGateway === gw.id && available;

                    const badgeText = !gw.configured
                      ? 'Coming Soon'
                      : !supportsCurrency
                        ? `${gw.currencies.join('/')} only`
                        : null;

                    return (
                      <button
                        key={gw.id}
                        type="button"
                        disabled={!available}
                        onClick={() => {
                          setSelectedGateway(gw.id);
                          setModalNotice(null);
                        }}
                        className={[
                          'w-full rounded-2xl p-4 text-left flex items-center justify-between gap-3 transition-all',
                          isSelected
                            ? 'voicey-glass-featured ring-1 ring-(--color-system-blue)/60 cursor-pointer'
                            : available
                              ? 'voicey-glass-inner hover:opacity-95 cursor-pointer'
                              : 'voicey-glass-inner opacity-50 cursor-not-allowed',
                        ].join(' ')}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-[10px] bg-(--color-primary-soft) border border-(--color-system-blue)/25 flex items-center justify-center text-(--color-system-blue) shrink-0">
                            {gw.flow === 'virtual_account' ? (
                              <Landmark className="w-4 h-4" />
                            ) : (
                              <CreditCard className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-semibold text-(--color-text)">
                              {gw.name}
                            </div>
                            <p className="text-[11px] text-(--color-text-secondary) mt-0.5">
                              {gw.tagline}
                            </p>
                          </div>
                        </div>

                        {badgeText ? (
                          <span className="text-[10px] font-medium px-2.5 py-0.5 rounded-full bg-(--color-surface-muted) text-(--color-text-tertiary) shrink-0">
                            {badgeText}
                          </span>
                        ) : isSelected ? (
                          <Check className="w-4 h-4 text-(--color-system-blue) shrink-0" />
                        ) : null}
                      </button>
                    );
                  })}

                {!isLoadingCatalog &&
                  gateways.filter((gw) => gw.enabled && gw.configured && gw.currencies.includes(currency))
                    .length === 0 && (
                    <div className="voicey-glass-inner rounded-[14px] px-4 py-3 text-xs text-(--color-text-secondary)">
                      No {currency} payment gateway is active right now. Switch currency to{' '}
                      <button
                        type="button"
                        onClick={() => handleCurrencySwitch(currency === 'USD' ? 'NGN' : 'USD')}
                        className="font-semibold text-(--color-system-blue) hover:underline cursor-pointer"
                      >
                        {currency === 'USD' ? 'NGN (₦)' : 'USD ($)'}
                      </button>{' '}
                      to continue checkout.
                    </div>
                  )}
              </div>
            </div>

            <div className="pt-3 border-t border-(--color-border)/50 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={isCreatingCheckout}
                onClick={() => {
                  setModalNotice(null);
                  setModalStep('pack');
                }}
                className="voicey-glass-pill rounded-full px-4 py-2 text-xs font-medium text-(--color-text-secondary) hover:text-(--color-text) inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>

              <button
                type="button"
                disabled={!canLaunchCheckout}
                onClick={() => void handleCreateCheckoutSummary()}
                className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-5 py-2.5 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
              >
                {isCreatingCheckout ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ArrowRight className="w-3.5 h-3.5" />
                )}
                <span>{isCreatingCheckout ? 'Preparing Summary…' : 'Review Order'}</span>
              </button>
            </div>
          </div>
        )}

        {/* VIEW 3: Order Summary & Proceed */}
        {currentView === 'summary' && activePayment && (
          <div className="space-y-4">
            <div className="voicey-glass-inner rounded-[18px] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--color-border)/50 pb-3">
                <div>
                  <div className="text-sm font-semibold text-(--color-text)">
                    {activePayment.package_name} · {activePayment.characters_granted.toLocaleString()} credits
                  </div>
                  <div className="text-xs font-mono-tabular text-(--color-text-secondary) mt-0.5">
                    Ref: {activePayment.gateway_reference}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {activeSandboxMode && (
                    <span className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold bg-(--color-warning-soft) border border-(--color-warning)/35 text-(--color-warning)">
                      Sandbox Test
                    </span>
                  )}
                  <span className="voicey-glass-pill rounded-full px-3 py-1 text-xs font-mono-tabular font-semibold text-(--color-text)">
                    {activePayment.currency === 'NGN'
                      ? `₦${(activePayment.amount_minor / 100).toLocaleString('en-NG')}`
                      : `$${(activePayment.amount_minor / 100).toFixed(2)}`}
                  </span>
                </div>
              </div>

              {activePayment.flow === 'virtual_account' && activePayment.virtual_account ? (
                <div className="space-y-3 text-xs">
                  <p className="text-(--color-text-secondary)">
                    Transfer the exact amount below to complete your credit top-up automatically:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="rounded-xl bg-(--color-surface-muted)/55 border border-(--color-border)/60 p-3">
                      <span className="text-[11px] text-(--color-text-tertiary) block">Bank</span>
                      <span className="font-semibold text-(--color-text)">
                        {activePayment.virtual_account.bank_name}
                      </span>
                    </div>
                    <div className="rounded-xl bg-(--color-surface-muted)/55 border border-(--color-border)/60 p-3 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] text-(--color-text-tertiary) block">
                          Account Number
                        </span>
                        <span className="font-mono-tabular text-sm font-semibold text-(--color-text)">
                          {activePayment.virtual_account.account_number}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyAccount(activePayment.virtual_account!.account_number)}
                        className="voicey-glass-pill rounded-full px-2.5 py-1 text-[11px] font-medium text-(--color-system-blue) inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedAccount ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedAccount ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-(--color-text-secondary) leading-relaxed">
                    Review your order details above and click <strong className="text-(--color-text)">Proceed</strong> to complete payment securely with{' '}
                    <span className="font-semibold text-(--color-text)">
                      {activePayment.gateway === 'squad'
                        ? 'Squad (GTCO)'
                        : activePayment.gateway === 'bachs'
                          ? 'Bachs.io'
                          : activePayment.gateway}
                    </span>
                    .
                  </p>

                  {isLocalHttpBachs && (
                    <p className="text-[11px] text-(--color-text-tertiary) leading-relaxed">
                      Localhost notice: Bachs redirects back automatically once deployed over HTTPS; after finishing sandbox payment locally, use your browser Back button to return here.
                    </p>
                  )}

                  {activePayment.checkout_url && (
                    <button
                      type="button"
                      disabled={isRedirecting || isVerifyingPayment}
                      onClick={handleProceedRedirect}
                      className="voicey-btn-accent voicey-pressable voicey-focus-ring w-full rounded-full px-5 py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-wait"
                    >
                      {isRedirecting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{isRedirecting ? 'Opening Secure Checkout…' : 'Proceed'}</span>
                    </button>
                  )}

                  {isRedirecting && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="rounded-xl px-3 py-2 bg-(--color-primary-soft) border border-(--color-system-blue)/25 text-[11px] text-(--color-text-secondary) flex items-center justify-center gap-2 animate-pulse"
                    >
                      <Loader2 className="w-3 h-3 animate-spin text-(--color-system-blue) shrink-0" />
                      <span>
                        Connecting to{' '}
                        <strong className="text-(--color-text)">
                          {activePayment.gateway === 'squad'
                            ? 'Squad (GTCO)'
                            : activePayment.gateway === 'bachs'
                              ? 'Bachs.io'
                              : activePayment.gateway}
                        </strong>
                        … stay on this tab.
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-(--color-border)/50">
                <button
                  type="button"
                  disabled={isRedirecting || isVerifyingPayment}
                  onClick={() => clearActivePayment()}
                  className="text-xs font-medium text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer disabled:opacity-45"
                >
                  ← back
                </button>

                <button
                  type="button"
                  disabled={isVerifyingPayment || isRedirecting}
                  onClick={() => void handleManualVerify()}
                  className="voicey-glass-pill rounded-full px-4 py-2 text-xs font-medium text-(--color-system-blue) inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isVerifyingPayment ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>{isVerifyingPayment ? 'Checking…' : 'Verify'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 4: Succeeded Confirmation */}
        {currentView === 'succeeded' && activePayment && (
          <div className="voicey-glass-inner rounded-[20px] p-6 text-center space-y-4">
            <m.div
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', duration: 0.55, bounce: 0.42 }}
              className="w-14 h-14 rounded-full bg-(--color-success-soft) border border-(--color-success)/35 text-(--color-success) flex items-center justify-center mx-auto"
            >
              <m.span
                initial={{ scale: 0.4, rotate: -20 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', duration: 0.45, bounce: 0.5, delay: 0.08 }}
                className="inline-flex"
              >
                <CheckCircle2 className="w-7 h-7" />
              </m.span>
            </m.div>
            <div className="space-y-1">
              <h4 className="text-base font-semibold text-(--color-text)">
                +{activePayment.characters_granted.toLocaleString()} credits added
              </h4>
              <p className="text-xs text-(--color-text-secondary)">
                {activePayment.package_name} verified via{' '}
                <span className="capitalize font-medium text-(--color-text)">{activePayment.gateway}</span>.
                Updated balance:{' '}
                <span className="font-mono-tabular font-semibold text-(--color-system-blue)">
                  <CreditCountUp value={user?.character_balance ?? 0} /> credits
                </span>
                .
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  clearActivePayment();
                  closeTopUp();
                }}
                className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-5 py-2 text-xs font-semibold cursor-pointer"
              >
                Back to Studio
              </button>
              <button
                type="button"
                onClick={() => clearActivePayment()}
                className="voicey-glass-pill rounded-full px-4 py-2 text-xs font-medium text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer"
              >
                Buy Another Pack
              </button>
            </div>
          </div>
        )}
        </m.div>
    </div>
  );
};
