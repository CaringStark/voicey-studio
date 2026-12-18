import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Laptop,
  Loader2,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import { DEFAULT_VERIFIED_SIGNUP_BONUS } from '../../../../shared';
import { BrandLogo } from '../../components/common/BrandLogo';
import { ThemeToggle } from '../../components/common/ThemeToggle';
import { TurnstileWidget } from '../../components/auth/TurnstileWidget';
import { useAuthStore } from '../../stores/useAuthStore';
import { useRuntimeStore } from '../../stores/useRuntimeStore';
import { IS_DESKTOP_TARGET, TURNSTILE_SITE_KEY } from '../../config/runtime';

interface WebAuthShellProps {
  mode: 'login' | 'signup' | 'verify-email' | 'forgot-password' | 'reset-password';
}

const HEADINGS: Record<WebAuthShellProps['mode'], { title: string; subtitle: string }> = {
  login: {
    title: 'Sign in to Studio',
    subtitle: 'Access your cloud voice library, credits, and studio exports.',
  },
  signup: {
    title: 'Create your studio account',
    subtitle: `Verify your email after signup to unlock ${DEFAULT_VERIFIED_SIGNUP_BONUS.toLocaleString()} free starter credits.`,
  },
  'verify-email': {
    title: 'Verify your email address',
    subtitle: 'Confirm ownership of your inbox to unlock cloud synthesis credits.',
  },
  'forgot-password': {
    title: 'Reset your password',
    subtitle: 'Enter your email address and we will send a one-hour recovery link.',
  },
  'reset-password': {
    title: 'Choose a new password',
    subtitle: 'Use at least 8 characters including a letter and a number.',
  },
};

export const WebAuthShell: React.FC<WebAuthShellProps> = ({ mode }) => {
  return <WebAuthForm key={mode} mode={mode} />;
};

const WebAuthForm: React.FC<WebAuthShellProps> = ({ mode }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tokenParam = searchParams.get('token') || '';

  const {
    user,
    isSubmitting,
    login,
    signup,
    verifyEmail,
    resendVerification,
    forgotPassword,
    resetPassword,
  } = useAuthStore();

  const {
    cloudApiUrl,
    setCloudApiUrl,
    setWorkspaceMode,
  } = useRuntimeStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [localError, setLocalError] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [editingServerUrl, setEditingServerUrl] = useState(false);
  const [serverUrlDraft, setServerUrlDraft] = useState(cloudApiUrl);

  const [signupAwaitingVerifyEmail, setSignupAwaitingVerifyEmail] = useState<string | null>(null);
  const [forgotSentMessage, setForgotSentMessage] = useState<string | null>(null);
  const [verifyState, setVerifyState] = useState<{
    status: 'idle' | 'verifying' | 'success' | 'error';
    message?: string;
    bonusChars?: number;
  }>(() => ({
    status: mode === 'verify-email' && tokenParam ? 'verifying' : 'idle',
  }));

  const autoVerifiedTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSec]);

  // Auto-submit email verification token once when landing from inbox link
  useEffect(() => {
    if (mode !== 'verify-email' || !tokenParam) return;
    if (autoVerifiedTokenRef.current === tokenParam) return;
    autoVerifiedTokenRef.current = tokenParam;

    verifyEmail(tokenParam)
      .then((res) => {
        setVerifyState({
          status: 'success',
          bonusChars: res.grantedBonusChars,
          message:
            res.grantedBonusChars > 0
              ? `${res.grantedBonusChars.toLocaleString()} free starter characters unlocked.`
              : 'Your email address is verified.',
        });
      })
      .catch((err) => {
        setVerifyState({
          status: 'error',
          message: err instanceof Error ? err.message : 'Verification link is invalid or expired.',
        });
      });
  }, [mode, tokenParam, verifyEmail]);

  const requireCaptchaIfConfigured = (): boolean => {
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setLocalError('Please complete the security verification challenge below.');
      return false;
    }
    return true;
  };

  const resetCaptcha = () => {
    setTurnstileToken('');
    setTurnstileResetKey((n) => n + 1);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!requireCaptchaIfConfigured()) return;

    try {
      await login(email, password, turnstileToken || undefined);
      navigate('/app', { replace: true });
    } catch (err) {
      resetCaptcha();
      setLocalError(err instanceof Error ? err.message : 'Invalid email or password.');
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!requireCaptchaIfConfigured()) return;

    try {
      const res = await signup(email, password, turnstileToken || undefined);
      setSignupAwaitingVerifyEmail(res.user.email);
      setCooldownSec(60);
    } catch (err) {
      resetCaptcha();
      setLocalError(err instanceof Error ? err.message : 'Could not create account.');
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!requireCaptchaIfConfigured()) return;

    try {
      const message = await forgotPassword(email, turnstileToken || undefined);
      setForgotSentMessage(message);
      setCooldownSec(60);
    } catch (err) {
      resetCaptcha();
      setLocalError(err instanceof Error ? err.message : 'Could not send reset email.');
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!tokenParam) {
      setLocalError('Missing password reset token in URL.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }

    try {
      await resetPassword(tokenParam, password);
      navigate('/login', { replace: true });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to reset password.');
    }
  };

  const handleResendVerification = async () => {
    setLocalError(null);
    const targetEmail = signupAwaitingVerifyEmail || email || user?.email;
    if (!user && !targetEmail) {
      setLocalError('Enter your account email first.');
      return;
    }
    if (!user && TURNSTILE_SITE_KEY && !turnstileToken) {
      setLocalError('Please complete the security challenge first.');
      return;
    }

    try {
      await resendVerification(user ? undefined : targetEmail, turnstileToken || undefined);
      setCooldownSec(60);
    } catch (err) {
      resetCaptcha();
      setLocalError(err instanceof Error ? err.message : 'Could not resend verification email.');
    }
  };

  const { title, subtitle } = HEADINGS[mode];

  return (
    <div className="min-h-screen voicey-atmosphere text-(--color-text) flex flex-col justify-between px-4 py-6 sm:py-10">
      <div className="max-w-md w-full mx-auto flex items-center justify-between">
        {IS_DESKTOP_TARGET ? (
          <button
            type="button"
            onClick={() => setWorkspaceMode('local')}
            className="voicey-glass-pill rounded-full px-3.5 py-1.5 inline-flex items-center gap-2 text-xs font-medium text-(--color-text-secondary) hover:text-(--color-text) transition-colors cursor-pointer"
          >
            <Laptop className="w-3.5 h-3.5 text-(--color-system-blue)" />
            <span>Switch to Local GPU</span>
          </button>
        ) : (
          <Link
            to="/"
            aria-label="Back to Voicey Home"
            className="voicey-glass-pill rounded-full px-3.5 py-1.5 inline-flex items-center gap-2 text-xs font-medium text-(--color-text-secondary) hover:text-(--color-text) transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <BrandLogo variant="wordmark" size="xs" decorative />
          </Link>
        )}
        <ThemeToggle compact />
      </div>

      <main className="w-full max-w-md mx-auto my-8">
        <m.div
          initial={{ opacity: 0, y: 10, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
          className="voicey-glass-card rounded-3xl p-6 sm:p-8 space-y-6"
        >
          {/* Header */}
          <div className="flex flex-col items-start gap-3.5">
            <BrandLogo variant="wordmark" size="md" />
            <div className="space-y-1 min-w-0">
              <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-(--color-text)">
                {title}
              </h1>
              <p className="text-[13px] leading-relaxed text-(--color-text-secondary)">{subtitle}</p>
            </div>
          </div>

          <AnimatePresence initial={false}>
            {localError && (
              <m.div
                key={localError}
                role="alert"
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: [0, -5, 5, -3, 3, 0] }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                className="rounded-xl px-3.5 py-2.5 text-xs border border-(--color-danger)/40 bg-(--color-danger-soft) text-(--color-danger)"
              >
                {localError}
              </m.div>
            )}
          </AnimatePresence>

          {/* Post-Signup Verification Waiting Panel */}
          {mode === 'signup' && signupAwaitingVerifyEmail ? (
            <div className="space-y-4">
              <div className="rounded-2xl p-4 bg-(--color-primary-soft) border border-(--color-system-blue)/30 flex items-start gap-3">
                <MailCheck className="w-5 h-5 text-(--color-system-blue) shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <p className="font-semibold text-(--color-text)">Check {signupAwaitingVerifyEmail}</p>
                  <p className="text-(--color-text-secondary) leading-relaxed">
                    Click the verification link in your inbox (or local dev terminal log) to claim your{' '}
                    <span className="font-mono-tabular font-semibold text-(--color-text)">
                      {DEFAULT_VERIFIED_SIGNUP_BONUS.toLocaleString()}
                    </span>{' '}
                    starter credits.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={isSubmitting || cooldownSec > 0}
                  onClick={handleResendVerification}
                  className="voicey-glass-pill w-full py-2.5 rounded-full text-xs font-medium text-(--color-text) inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSubmitting ? 'animate-spin' : ''}`} />
                  <span>
                    {cooldownSec > 0
                      ? `Resend available in ${cooldownSec}s`
                      : 'Resend verification email'}
                  </span>
                </button>

                <Link
                  to="/app"
                  className="w-full py-2.5 rounded-full bg-(--color-primary) hover:bg-(--color-primary-hover) text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all"
                >
                  <span>Continue to Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ) : mode === 'verify-email' ? (
            <div className="space-y-4">
              {verifyState.status === 'verifying' && (
                <div className="py-8 flex flex-col items-center gap-3 text-xs text-(--color-text-secondary)">
                  <Loader2 className="w-6 h-6 animate-spin text-(--color-system-blue)" />
                  <span>Verifying your email link…</span>
                </div>
              )}

              {verifyState.status === 'success' && (
                <div className="space-y-4">
                  <div className="rounded-2xl p-4 bg-(--color-success-soft) border border-(--color-success)/35 flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-(--color-success) shrink-0 mt-0.5" />
                    <div className="text-xs space-y-1">
                      <p className="font-semibold text-(--color-text)">Verification complete</p>
                      <p className="text-(--color-text-secondary)">{verifyState.message}</p>
                    </div>
                  </div>
                  <Link
                    to={user ? '/app' : '/login'}
                    className="w-full py-2.5 rounded-full bg-(--color-primary) hover:bg-(--color-primary-hover) text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all"
                  >
                    <span>{user ? 'Open Cloud Studio' : 'Sign in to Open Studio'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}

              {(verifyState.status === 'idle' || verifyState.status === 'error') && (
                <div className="space-y-4">
                  {verifyState.status === 'error' && verifyState.message && (
                    <p className="text-xs text-(--color-danger)">{verifyState.message}</p>
                  )}

                  {!user && (
                    <>
                      <label className="block space-y-1.5 text-xs">
                        <span className="font-medium text-(--color-text-secondary)">Account Email</span>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full rounded-xl border border-(--color-border) bg-(--color-surface-muted)/50 px-3.5 py-2.5 text-sm text-(--color-text) placeholder:text-(--color-text-tertiary)"
                        />
                      </label>
                      <TurnstileWidget
                        onVerify={setTurnstileToken}
                        onExpire={() => setTurnstileToken('')}
                        resetSignal={turnstileResetKey}
                      />
                    </>
                  )}

                  <button
                    type="button"
                    disabled={isSubmitting || cooldownSec > 0}
                    onClick={handleResendVerification}
                    className="w-full py-2.5 rounded-full bg-(--color-primary) hover:bg-(--color-primary-hover) text-white text-xs font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSubmitting ? 'animate-spin' : ''}`} />
                    <span>
                      {cooldownSec > 0
                        ? `Resend available in ${cooldownSec}s`
                        : 'Send new verification email'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          ) : mode === 'forgot-password' ? (
            forgotSentMessage ? (
              <div className="space-y-4">
                <div className="rounded-2xl p-4 bg-(--color-primary-soft) border border-(--color-system-blue)/30 text-xs text-(--color-text-secondary) leading-relaxed">
                  {forgotSentMessage}
                </div>
                <Link
                  to="/login"
                  className="w-full py-2.5 rounded-full bg-(--color-primary) hover:bg-(--color-primary-hover) text-white text-xs font-medium inline-flex items-center justify-center"
                >
                  Return to Sign In
                </Link>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <label className="block space-y-1.5 text-xs">
                  <span className="font-medium text-(--color-text-secondary)">Email Address</span>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-(--color-border) bg-(--color-surface-muted)/50 px-3.5 py-2.5 text-sm text-(--color-text) placeholder:text-(--color-text-tertiary)"
                  />
                </label>

                <TurnstileWidget
                  onVerify={setTurnstileToken}
                  onExpire={() => setTurnstileToken('')}
                  resetSignal={turnstileResetKey}
                />

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-2.5 rounded-full bg-(--color-primary) hover:bg-(--color-primary-hover) text-white text-[13px] font-medium inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Send Reset Link</span>
                </button>
              </form>
            )
          ) : mode === 'reset-password' ? (
            <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-(--color-text-secondary)">New Password</span>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full rounded-xl border border-(--color-border) bg-(--color-surface-muted)/50 px-3.5 py-2.5 pr-10 text-sm text-(--color-text) placeholder:text-(--color-text-tertiary)"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-(--color-text-tertiary) hover:text-(--color-text) p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>

              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-(--color-text-secondary)">Confirm Password</span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  className="w-full rounded-xl border border-(--color-border) bg-(--color-surface-muted)/50 px-3.5 py-2.5 text-sm text-(--color-text) placeholder:text-(--color-text-tertiary)"
                />
              </label>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 rounded-full bg-(--color-primary) hover:bg-(--color-primary-hover) text-white text-[13px] font-medium inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Update Password</span>
              </button>
            </form>
          ) : (
            /* Login / Signup Forms */
            <form
              onSubmit={mode === 'login' ? handleLoginSubmit : handleSignupSubmit}
              className="space-y-4"
            >
              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-(--color-text-secondary)">Email Address</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-(--color-border) bg-(--color-surface-muted)/50 px-3.5 py-2.5 text-sm text-(--color-text) placeholder:text-(--color-text-tertiary)"
                />
              </label>

              <label className="block space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-(--color-text-secondary)">Password</span>
                  {mode === 'login' && (
                    <Link
                      to="/forgot-password"
                      className="text-[11px] text-(--color-system-blue) hover:underline"
                    >
                      Forgot password?
                    </Link>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'signup' ? 8 : 1}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? '8+ chars with a letter & number' : 'Enter password'}
                    className="w-full rounded-xl border border-(--color-border) bg-(--color-surface-muted)/50 px-3.5 py-2.5 pr-10 text-sm text-(--color-text) placeholder:text-(--color-text-tertiary)"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-(--color-text-tertiary) hover:text-(--color-text) p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>

              <TurnstileWidget
                onVerify={setTurnstileToken}
                onExpire={() => setTurnstileToken('')}
                resetSignal={turnstileResetKey}
              />

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 rounded-full bg-(--color-primary) hover:bg-(--color-primary-hover) text-white text-[13px] font-medium inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-all cursor-pointer"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{mode === 'login' ? 'Sign In' : 'Create Account'}</span>
              </button>

              {mode === 'signup' && (
                <p className="text-[11px] text-(--color-text-tertiary) text-center leading-relaxed">
                  By creating an account you agree to our{' '}
                  <Link to="/terms" className="text-(--color-system-blue) hover:underline">
                    Terms
                  </Link>
                  ,{' '}
                  <Link to="/privacy" className="text-(--color-system-blue) hover:underline">
                    Privacy Policy
                  </Link>
                  , and explicit voice-consent rules.
                </p>
              )}
            </form>
          )}

          {/* Footer Switch Links */}
          <div className="pt-4 border-t border-(--color-border)/50 flex flex-wrap items-center justify-between gap-2 text-xs text-(--color-text-secondary)">
            {mode !== 'login' ? (
              <Link to="/login" className="font-medium text-(--color-system-blue) hover:underline">
                Already have an account? Sign in
              </Link>
            ) : (
              <Link to="/signup" className="font-medium text-(--color-system-blue) hover:underline">
                Create free account
              </Link>
            )}
            <Link to="/terms" className="hover:text-(--color-text)">
              Terms &amp; Privacy
            </Link>
          </div>
        </m.div>
      </main>

      <footer className="text-center text-[11px] text-(--color-text-tertiary) space-y-2">
        <div>Voicey Cloud Studio · Protected by Cloudflare Turnstile</div>
        {IS_DESKTOP_TARGET && (
          <div className="max-w-md mx-auto">
            {editingServerUrl ? (
              <div className="flex items-center gap-2 justify-center">
                <input
                  type="url"
                  value={serverUrlDraft}
                  onChange={(e) => setServerUrlDraft(e.target.value)}
                  className="font-mono-tabular text-[11px] px-2.5 py-1 rounded-lg border border-(--color-border) bg-(--color-surface-muted)/50 text-(--color-text) w-64"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = setCloudApiUrl(serverUrlDraft);
                    setServerUrlDraft(clean);
                    setEditingServerUrl(false);
                  }}
                  className="text-[11px] font-medium text-(--color-system-blue) hover:underline cursor-pointer"
                >
                  Save
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setServerUrlDraft(cloudApiUrl);
                  setEditingServerUrl(true);
                }}
                className="text-[11px] text-(--color-text-secondary) hover:text-(--color-text) underline underline-offset-2 cursor-pointer"
              >
                Cloud API: {cloudApiUrl.replace(/^https?:\/\//, '')}
              </button>
            )}
          </div>
        )}
      </footer>
    </div>
  );
};
