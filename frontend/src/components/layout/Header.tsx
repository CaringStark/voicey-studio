import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Cloud,
  CreditCard,
  Laptop,
  LogOut,
  Menu,
  Plus,
  ReceiptText,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useBillingStore } from '../../stores/useBillingStore';
import { useIsLocalEngine, useRuntimeStore } from '../../stores/useRuntimeStore';
import { FloatingMenuPortal } from '../common/FloatingMenuPortal';
import { ThemeToggle } from '../common/ThemeToggle';
import { IS_DESKTOP_TARGET, IS_DEV_MODE } from '../../config/runtime';

interface HeaderProps {
  title: string;
  subtitle: string;
  onOpenMobileMenu?: () => void;
}

function formatCompactCredits(credits: number): string {
  if (credits >= 10_000) {
    const compact = (credits / 1000).toFixed(1).replace(/\.0$/, '');
    return `${compact}K`;
  }
  return credits.toLocaleString();
}

function getInitials(email: string | undefined): string {
  if (!email) return 'VC';
  const name = email.split('@')[0] || 'vc';
  const parts = name.split(/[._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export const Header: React.FC<HeaderProps> = ({ title, subtitle, onOpenMobileMenu }) => {
  const { health, openBillingTransactions } = useAppStore();
  const { user, logout } = useAuthStore();
  const openTopUp = useBillingStore((s) => s.openTopUp);
  const isLocalEngine = useIsLocalEngine();
  const setWorkspaceMode = useRuntimeStore((s) => s.setWorkspaceMode);
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const avatarBtnRef = useRef<HTMLButtonElement | null>(null);
  const modelLoaded = health?.model_loaded ?? true;

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/', { replace: true });
  };

  const handleTopUpClick = () => {
    setMenuOpen(false);
    openTopUp();
  };

  return (
    <header
      className="relative z-20 voicey-glass-nav md:rounded-[20px] min-h-14 border-b md:border px-3 sm:px-6 pb-1.5 sm:pb-0 flex items-center justify-between gap-2 shrink-0"
      role="banner"
      style={{ paddingTop: 'max(0.375rem, env(safe-area-inset-top))' }}
    >
      {/* Mobile Drawer Trigger & Page Title */}
      <div className="flex items-center gap-2.5 min-w-0 shrink">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="md:hidden w-9 h-9 rounded-full voicey-glass-pill flex items-center justify-center text-(--color-text) shrink-0 cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}
        <div className="min-w-0">
          <h2 className="text-[15px] sm:text-[17px] font-semibold tracking-tight text-(--color-text) leading-tight truncate">
            {title}
          </h2>
          <p className="text-xs text-(--color-text-secondary) font-normal mt-0.5 leading-none hidden sm:block truncate">
            {subtitle}
          </p>
        </div>
      </div>

      {/* Right Utility Bar */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {isLocalEngine ? (
          <>
            <ThemeToggle compact />
            {IS_DEV_MODE ? (
              <div
                className="voicey-glass-pill flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium text-(--color-text-secondary)"
                aria-label={modelLoaded ? 'Engine ready' : 'Engine loading'}
              >
                <span
                  className={[
                    'w-2 h-2 rounded-full shrink-0',
                    modelLoaded ? 'bg-(--color-success)' : 'bg-(--color-warning)',
                  ].join(' ')}
                />
                <span className="text-(--color-text) hidden sm:inline">
                  {health?.active_model || 'Qwen3-TTS 0.6B'}
                </span>
                <span className="border-l border-(--color-border) pl-2 text-(--color-success) font-semibold">
                  {modelLoaded ? 'Ready' : 'Loading…'}
                </span>
              </div>
            ) : (
              <div
                className="voicey-glass-pill flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-(--color-text-secondary)"
                aria-label={modelLoaded ? 'Engine ready' : 'Engine loading'}
              >
                <span
                  className={[
                    'w-2 h-2 rounded-full shrink-0',
                    modelLoaded ? 'bg-(--color-success)' : 'bg-(--color-warning)',
                  ].join(' ')}
                />
                <Laptop className="w-3.5 h-3.5 text-(--color-system-blue)" />
                <span className="hidden sm:inline text-(--color-text)">Local GPU</span>
                <span className="border-l border-(--color-border) pl-1.5 text-(--color-text-secondary)">
                  {modelLoaded ? 'Ready' : 'Loading…'}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => setWorkspaceMode('cloud')}
              title="Switch to Voicey Cloud Studio"
              className="voicey-glass-pill rounded-full px-2.5 py-1.5 inline-flex items-center gap-1 text-xs font-medium text-(--color-system-blue) hover:opacity-90 cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cloud</span>
            </button>
          </>
        ) : (
          <>
            {/* Verified Credit Balance Pill (also opens Top Up on tap on mobile) */}
            <button
              type="button"
              data-tour="topup-pill"
              onClick={handleTopUpClick}
              title={`Total: ${(user?.character_balance ?? 0).toLocaleString()} credits (Plan: ${(user?.plan_credits ?? 0).toLocaleString()} · Top-Up: ${(user?.topup_credits ?? user?.character_balance ?? 0).toLocaleString()}) · Click to manage`}
              className="voicey-glass-pill rounded-full px-3 py-1.5 flex items-center gap-1.5 text-xs hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
            >
              <ShieldCheck
                className={[
                  'w-3.5 h-3.5 shrink-0',
                  user?.email_verified ? 'text-(--color-system-blue)' : 'text-(--color-warning)',
                ].join(' ')}
              />
              <span className="font-mono-tabular font-medium text-(--color-text)">
                {formatCompactCredits(user?.character_balance ?? 0)} credits
              </span>
              {user?.subscription?.status === 'active' && (
                <span className="hidden sm:inline-flex rounded-full px-1.5 py-0.5 text-[10px] font-semibold bg-(--color-primary-soft) text-(--color-system-blue)">
                  {user.subscription.plan_tier === 'pro_studio' ? 'Pro' : 'Creator'}
                </span>
              )}
            </button>

            {/* + Top Up Pill Button */}
            <button
              type="button"
              onClick={handleTopUpClick}
              className="voicey-glass-pill rounded-full px-3 py-1.5 hidden sm:inline-flex items-center gap-1 text-xs font-medium text-(--color-text) hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-(--color-system-blue)" />
              <span>Top Up</span>
            </button>

            <ThemeToggle compact />

            {/* Account Capsule Menu */}
            {user && (
              <>
                <button
                  ref={avatarBtnRef}
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-expanded={menuOpen}
                  aria-label="Account menu"
                  className="voicey-glass-pill rounded-full pl-1 pr-2.5 py-1 flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="w-6 h-6 rounded-full bg-(--color-system-blue)/25 border border-(--color-system-blue)/40 flex items-center justify-center text-[11px] font-semibold text-(--color-text)">
                    {getInitials(user.email)}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-(--color-text-secondary) transition-transform ${
                      menuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <FloatingMenuPortal
                  open={menuOpen}
                  anchorRef={avatarBtnRef}
                  onClose={() => setMenuOpen(false)}
                  align="right"
                  minWidth={230}
                  maxWidth={270}
                >
                  <div role="menu" className="space-y-1">
                    <div className="px-3 py-2 border-b border-(--color-border)/50">
                      <p className="text-xs font-medium text-(--color-text) truncate">
                        {user.email}
                      </p>
                      <p className="text-[11px] text-(--color-text-secondary) mt-0.5">
                        {user.subscription?.status === 'active'
                          ? user.subscription.plan_name
                          : user.email_verified
                            ? 'Verified Account'
                            : 'Awaiting Email Verification'}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleTopUpClick}
                      className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-(--color-text) hover:bg-(--color-surface-muted)/60 inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <CreditCard className="w-3.5 h-3.5 text-(--color-system-blue)" />
                      <span>Plans &amp; Credits</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        openBillingTransactions();
                      }}
                      className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-(--color-text) hover:bg-(--color-surface-muted)/60 inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <ReceiptText className="w-3.5 h-3.5 text-(--color-system-blue)" />
                      <span>Billing &amp; Transactions</span>
                    </button>
                    {user.role === 'admin' && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          navigate('/admin');
                        }}
                        className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-(--color-text) hover:bg-(--color-surface-muted)/60 inline-flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <ShieldAlert className="w-3.5 h-3.5 text-(--color-warning)" />
                        <span>Admin Portal</span>
                      </button>
                    )}
                    {IS_DESKTOP_TARGET && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          setWorkspaceMode('local');
                        }}
                        className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-(--color-text) hover:bg-(--color-surface-muted)/60 inline-flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <Laptop className="w-3.5 h-3.5 text-(--color-system-blue)" />
                        <span>Switch to Local GPU</span>
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleLogout()}
                      className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-(--color-danger) hover:bg-(--color-danger-soft) inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </FloatingMenuPortal>
              </>
            )}
          </>
        )}
      </div>
    </header>
  );
};
