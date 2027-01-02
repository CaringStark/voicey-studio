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
import { PromoRedeemBox } from '../../components/billing/PromoRedeemBox';
import { LivingWall } from '../../components/web/LivingWall';
import { SegmentedPill } from '../../components/web/SegmentedPill';
import { useAuthStore } from '../../stores/useAuthStore';
import { useRuntimeStore } from '../../stores/useRuntimeStore';
import { useSeo } from '../../hooks/useSeo';
import { IS_DESKTOP_TARGET, TURNSTILE_SITE_KEY } from '../../config/runtime';

interface WebAuthShellProps {
  mode: 'login' | 'signup' | 'verify-email' | 'forgot-password' | 'reset-password';
}

const AUTH_MODE_OPTIONS = [
  { value: 'signup' as const, label: 'Sign up' },
  { value: 'login' as const, label: 'Log in' },
];

const HEADINGS: Record<WebAuthShellProps['mode'], { title: string; subtitle: string }> = {
  login: {
    title: 'Welcome back',
    subtitle: 'Your studio is exactly where you left it.',
  },
  signup: {
    title: 'Create your studio account',
    subtitle: `Voice cloning, presets, and studio exports. Verify your email for ${DEFAULT_VERIFIED_SIGNUP_BONUS.toLocaleString()} free starter credits.`,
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

const AUTH_SEO: Record<WebAuthShellProps['mode'], { title: string; description: string }> = {
  login: {
    title: 'Sign in — Voicey',
    description: 'Sign in to your Voicey studio account to clone voices, synthesize speech, and export audio.',
  },
  signup: {
    title: 'Create a free Voicey account',
    description: `Create a Voicey account and get ${DEFAULT_VERIFIED_SIGNUP_BONUS.toLocaleString()} free starter credits after email verification. Voice cloning, voice design, and 10-language text-to-speech.`,
  },
  'verify-email': {
    title: 'Verify your email — Voicey',
    description: 'Confirm your email address to unlock your Voicey starter synthesis credits.',
  },
  'forgot-password': {
    title: 'Reset your password — Voicey',
    description: 'Request a one-hour password reset link for your Voicey account.',
  },
  'reset-password': {
    title: 'Choose a new password — Voicey',
    description: 'Set a new password for your Voicey account.',
  },
};

export const WebAuthShell: React.FC<WebAuthShellProps> = ({ mode }) => {
  return <WebAuthForm key={mode} mode={mode} />;
};

const WebAuthForm: React.FC<WebAuthShellProps> = ({ mode }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tokenParam = searchParams.get('token') || '';

  useSeo({
    title: AUTH_SEO[mode].title,
    description: AUTH_SEO[mode].description,
    noindex: true,
  });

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
  const [showCodePanel, setShowCodePanel] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [localError, setLocalError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');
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

  useEffect(() => {
    if (mode !== 'verify-email' || !tokenParam) return;
    if (autoVerifiedTokenRef.current === tokenParam) return;
    autoVerifiedTokenRef.current = tokenParam;

    verifyEmail(tokenParam)
      .then((res) => {
        const msg =
          res.grantedBonusChars > 0
            ? `${res.grantedBonusChars.toLocaleString()} free starter characters unlocked.`
            : 'Your email address is verified.';
        setStatusMessage(msg);
        setVerifyState({
          status: 'success',
          bonusChars: res.grantedBonusChars,
          message: msg,
        });
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : 'Verification link is invalid or expired.';
        setVerifyState({ status: 'error', message: msg });
      });
  }, [mode, tokenParam, verifyEmail]);

  const switchAuthMode = (target: 'login' | 'signup') => {
    if (target === mode) return;
    const params = new URLSearchParams(searchParams);
    params.delete('token');
    const query = params.toString();
    navigate(`/${target}${query ? `?${query}` : ''}`);
  };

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
    setStatusMessage('');
    if (!requireCaptchaIfConfigured()) return;

    setStatusMessage('Signing you in…');
    try {
      await login(email, password, turnstileToken || undefined);
      navigate('/app', { replace: true });
    } catch (err) {
      setStatusMessage('');
      resetCaptcha();
      setLocalError(err instanceof Error ? err.message : 'Invalid email or password.');
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setStatusMessage('');
    if (!requireCaptchaIfConfigured()) return;

    setStatusMessage('Creating your studio account…');
    try {
      const res = await signup(email, password, turnstileToken || undefined);
      setSignupAwaitingVerifyEmail(res.user.email);
      setStatusMessage('Verification email sent. Check your inbox.');
      setCooldownSec(60);
    } catch (err) {
      setStatusMessage('');
      resetCaptcha();
      setLocalError(err instanceof Error ? err.message : 'Could not create account.');
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setStatusMessage('');
    if (!requireCaptchaIfConfigured()) return;

    setStatusMessage('Sending recovery link…');
    try {
      const message = await forgotPassword(email, turnstileToken || undefined);
      setForgotSentMessage(message);
      setStatusMessage('Recovery link sent.');
      setCooldownSec(60);
    } catch (err) {
      setStatusMessage('');
      resetCaptcha();
      setLocalError(err instanceof Error ? err.message : 'Could not send reset email.');
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setStatusMessage('');
    if (!tokenParam) {
      setLocalError('Missing password reset token in URL.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }

    setStatusMessage('Updating your password…');
    try {
      await resetPassword(tokenParam, password);
      navigate('/login', { replace: true });
    } catch (err) {
      setStatusMessage('');
      setLocalError(err instanceof Error ? err.message : 'Unable to reset password.');
    }
  };

  const handleResendVerification = async () => {
    setLocalError(null);
    setStatusMessage('');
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
      setStatusMessage('New verification email sent.');
      setCooldownSec(60);
    } catch (err) {
      resetCaptcha();
      setLocalError(err instanceof Error ? err.message : 'Could not resend verification email.');
    }
  };

  const { title, subtitle } = HEADINGS[mode];
  const isLoginOrSignup = mode === 'login' || mode === 'signup';

  return (
    <div className="relative min-h-dvh max-md:flex max-md:flex-col md:h-dvh bg-(--color-bg) text-(--color-text) overflow-x-hidden">
      {/* Left living wall (banner on mobile, split 52.38% on md+) */}
      <div className="relative max-md:min-h-[230px] max-md:flex-[1_0_230px] overflow-hidden md:absolute md:inset-y-0 md:right-[47.62%] md:left-0">
        <LivingWall />

        <Link
          to="/"
          aria-label="Voicey Home"
          className="hidden md:flex absolute top-6 left-7 z-[3] rounded-[10px] voicey-focus-ring"
        >
          <BrandLogo variant="wordmark" size="sm" />
        </Link>

        <div className="hidden md:block absolute bottom-7 left-7 z-[4] max-w-[420px] w-[min(420px,calc(100%-56px))]">
          <p className="text-[30px] font-bold leading-[1.1] tracking-[-0.03em] text-(--color-text) text-balance">
            Think it? Hear it with Voicey.
            <span className="voicey-caret" aria-hidden="true" />
          </p>
        </div>
      </div>

      {/* Right borderless form column */}
      <main className="relative isolate z-[2] flex flex-col px-[18px] pb-[max(28px,env(safe-area-inset-bottom))] max-md:-mt-14 md:ml-[52.38%] md:h-full md:min-h-0 md:overflow-auto md:px-6 md:py-8 voicey-scroll-slim">
        <div className="flex items-center justify-between gap-2 pb-4 md:pb-2">
          {IS_DESKTOP_TARGET ? (
            <button
              type="button"
              onClick={() => setWorkspaceMode('local')}
              className="voicey-btn-tonal voicey-pressable voicey-focus-ring rounded-full px-3 h-8 inline-flex items-center gap-1.5 text-[12px] font-medium cursor-pointer"
            >
              <Laptop className="w-3.5 h-3.5 text-(--color-system-blue)" />
              <span>Local GPU</span>
            </button>
          ) : (
            <Link
              to="/"
              aria-label="Back to Voicey Home"
              className="voicey-focus-ring rounded-full h-8 px-2 -ml-2 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-(--color-text-2) hover:text-(--color-text) transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="md:hidden">
                <BrandLogo variant="wordmark" size="xs" decorative />
              </span>
              <span className="hidden md:inline">Back home</span>
            </Link>
          )}
          <ThemeToggle compact />
        </div>

        <div className="voicey-step-in mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center py-[18px]">
          {isLoginOrSignup && !signupAwaitingVerifyEmail && (
            <div className="mb-[22px]">
              <SegmentedPill
                options={AUTH_MODE_OPTIONS}
                value={mode}
                onChange={switchAuthMode}
                ariaLabel="Sign up or log in"
                layoutId="auth-mode-pill"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <h1 className="text-[26px] leading-[1.15] font-bold tracking-[-0.03em] text-(--color-text) text-balance">
              {title}
            </h1>
            <p className="mt-1.5 mb-5 text-[13px] leading-[1.45] text-(--color-text-2)">
              {subtitle}
            </p>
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
                className="mb-3 rounded-[12px] px-3.5 py-2.5 text-[12px] border border-(--color-danger)/35 bg-(--color-danger-soft) text-(--color-danger)"
              >
                {localError}
              </m.div>
            )}
          </AnimatePresence>

          {mode === 'signup' && signupAwaitingVerifyEmail ? (
            <div className="space-y-4">
              <div className="rounded-[16px] p-4 bg-(--color-primary-soft) border border-(--color-system-blue)/30 flex items-start gap-3">
                <MailCheck className="w-5 h-5 text-(--color-system-blue) shrink-0 mt-0.5" />
                <div className="text-[12.5px] space-y-1">
                  <p className="font-semibold text-(--color-text)">
                    Check {signupAwaitingVerifyEmail}
                  </p>
                  <p className="text-(--color-text-2) leading-relaxed">
                    Click the verification link in your inbox to unlock{' '}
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
                  className="voicey-btn-tonal voicey-pressable voicey-focus-ring w-full h-[42px] rounded-full text-[12.5px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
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
                  className="voicey-btn-accent voicey-pressable voicey-focus-ring w-full h-11 rounded-full text-[13px] font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <span>Continue to Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ) : mode === 'verify-email' ? (
            <div className="space-y-4">
              {verifyState.status === 'verifying' && (
                <div className="py-8 flex flex-col items-center gap-3 text-[12.5px] text-(--color-text-2)">
                  <Loader2 className="w-6 h-6 animate-spin text-(--color-system-blue)" />
                  <span>Verifying your email link…</span>
                </div>
              )}

              {verifyState.status === 'success' && (
                <div className="space-y-4">
                  <div className="rounded-[16px] p-4 bg-(--color-success-soft) border border-(--color-success)/35 flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-(--color-success) shrink-0 mt-0.5" />
                    <div className="text-[12.5px] space-y-1">
                      <p className="font-semibold text-(--color-text)">Verification complete</p>
                      <p className="text-(--color-text-2)">{verifyState.message}</p>
                    </div>
                  </div>
                  <Link
                    to={user ? '/app' : '/login'}
                    className="voicey-btn-accent voicey-pressable voicey-focus-ring w-full h-11 rounded-full text-[13px] font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <span>{user ? 'Open Cloud Studio' : 'Sign in to Open Studio'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}

              {(verifyState.status === 'idle' || verifyState.status === 'error') && (
                <div className="space-y-3">
                  {verifyState.status === 'error' && verifyState.message && (
                    <p className="text-[12.5px] text-(--color-danger)">{verifyState.message}</p>
                  )}

                  {!user && (
                    <>
                      <label className="block">
                        <span className="block mt-3 mb-1.5 text-[11.5px] font-semibold text-(--color-text-2)">
                          Account Email
                        </span>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="voicey-field-pill w-full h-[42px] rounded-[12px] px-3.5 text-[13.5px] text-(--color-text) placeholder:text-(--color-text-3)"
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
                    className="voicey-btn-accent voicey-pressable voicey-focus-ring mt-2 w-full h-11 rounded-full text-[13px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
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
                <div className="rounded-[16px] p-4 bg-(--color-primary-soft) border border-(--color-system-blue)/30 text-[12.5px] text-(--color-text-2) leading-relaxed">
                  {forgotSentMessage}
                </div>
                <Link
                  to="/login"
                  className="voicey-btn-accent voicey-pressable voicey-focus-ring w-full h-11 rounded-full text-[13px] font-semibold inline-flex items-center justify-center"
                >
                  Return to Sign In
                </Link>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="space-y-1">
                <label className="block">
                  <span className="block mt-3 mb-1.5 text-[11.5px] font-semibold text-(--color-text-2)">
                    Email Address
                  </span>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="voicey-field-pill w-full h-[42px] rounded-[12px] px-3.5 text-[13.5px] text-(--color-text) placeholder:text-(--color-text-3)"
                  />
                </label>

                <div className="pt-3">
                  <TurnstileWidget
                    onVerify={setTurnstileToken}
                    onExpire={() => setTurnstileToken('')}
                    resetSignal={turnstileResetKey}
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="voicey-btn-accent voicey-pressable voicey-focus-ring mt-4 w-full h-11 rounded-full text-[13px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Send Reset Link</span>
                </button>
              </form>
            )
          ) : mode === 'reset-password' ? (
            <form onSubmit={handleResetPasswordSubmit} className="space-y-1">
              <label className="block">
                <span className="block mt-3 mb-1.5 text-[11.5px] font-semibold text-(--color-text-2)">
                  New Password
                </span>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="voicey-field-pill w-full h-[42px] rounded-[12px] px-3.5 pr-10 text-[13.5px] text-(--color-text) placeholder:text-(--color-text-3)"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-(--color-text-3) hover:text-(--color-text) p-1 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>

              <label className="block">
                <span className="block mt-3 mb-1.5 text-[11.5px] font-semibold text-(--color-text-2)">
                  Confirm Password
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  className="voicey-field-pill w-full h-[42px] rounded-[12px] px-3.5 text-[13.5px] text-(--color-text) placeholder:text-(--color-text-3)"
                />
              </label>

              <button
                type="submit"
                disabled={isSubmitting}
                className="voicey-btn-accent voicey-pressable voicey-focus-ring mt-4 w-full h-11 rounded-full text-[13px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Update Password</span>
              </button>
            </form>
          ) : (
            <form
              onSubmit={mode === 'login' ? handleLoginSubmit : handleSignupSubmit}
              className="space-y-1"
            >
              <label className="block">
                <span className="block mt-1 mb-1.5 text-[11.5px] font-semibold text-(--color-text-2)">
                  Email Address
                </span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="voicey-field-pill w-full h-[42px] rounded-[12px] px-3.5 text-[13.5px] text-(--color-text) placeholder:text-(--color-text-3)"
                />
              </label>

              <label className="block">
                <div className="flex items-center justify-between mt-3 mb-1.5">
                  <span className="text-[11.5px] font-semibold text-(--color-text-2)">
                    Password
                  </span>
                  {mode === 'login' && (
                    <Link
                      to="/forgot-password"
                      className="text-[11.5px] text-(--color-system-blue) hover:underline"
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
                    placeholder={
                      mode === 'signup' ? '8+ chars with a letter & number' : 'Enter password'
                    }
                    className="voicey-field-pill w-full h-[42px] rounded-[12px] px-3.5 pr-10 text-[13.5px] text-(--color-text) placeholder:text-(--color-text-3)"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-(--color-text-3) hover:text-(--color-text) p-1 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>

              {mode === 'signup' && (
                <div className="pt-2.5">
                  <button
                    type="button"
                    onClick={() => setShowCodePanel((open) => !open)}
                    className="text-[12px] font-medium text-(--color-text-2) hover:text-(--color-text) underline underline-offset-2 cursor-pointer"
                  >
                    {showCodePanel ? 'Hide promo code note' : 'Have a code?'}
                  </button>
                  {showCodePanel && (
                    <div className="mt-2">
                      {user?.email_verified ? (
                        <PromoRedeemBox compact />
                      ) : (
                        <p className="text-[11.5px] leading-relaxed text-(--color-text-3)">
                          Create and verify your account first, then redeem promo codes inside Studio Billing for instant bonus credits.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="pt-3">
                <TurnstileWidget
                  onVerify={setTurnstileToken}
                  onExpire={() => setTurnstileToken('')}
                  resetSignal={turnstileResetKey}
                />
              </div>

              {mode === 'signup' && (
                <p className="mt-3.5 text-[12px] leading-[1.45] text-(--color-text-3)">
                  By continuing you agree to our{' '}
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

              <button
                type="submit"
                disabled={isSubmitting}
                className="voicey-btn-accent voicey-pressable voicey-focus-ring mt-4 w-full h-11 rounded-full text-[13px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{mode === 'login' ? 'Sign in' : 'Create account'}</span>
              </button>
            </form>
          )}

          {/* Accessible live status slot */}
          <div
            role="status"
            aria-live="polite"
            className="mt-3 min-h-4 text-[12px] text-(--color-text-2)"
          >
            {statusMessage}
          </div>

          <div className="mt-6 pt-4 border-t border-(--color-hairline) flex flex-wrap items-center justify-between gap-2 text-[12px] text-(--color-text-2)">
            {mode !== 'login' ? (
              <Link
                to="/login"
                className="font-semibold text-(--color-system-blue) hover:underline"
              >
                Already have an account? Sign in
              </Link>
            ) : (
              <Link
                to="/signup"
                className="font-semibold text-(--color-system-blue) hover:underline"
              >
                Create free account
              </Link>
            )}
            <Link to="/terms" className="hover:text-(--color-text)">
              Terms &amp; Privacy
            </Link>
          </div>

          {IS_DESKTOP_TARGET && (
            <div className="mt-5 text-[11px] text-(--color-text-3)">
              {editingServerUrl ? (
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={serverUrlDraft}
                    onChange={(e) => setServerUrlDraft(e.target.value)}
                    className="voicey-field-pill font-mono-tabular text-[11px] px-2.5 h-8 rounded-lg text-(--color-text) flex-1 min-w-0"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = setCloudApiUrl(serverUrlDraft);
                      setServerUrlDraft(clean);
                      setEditingServerUrl(false);
                    }}
                    className="text-[11px] font-semibold text-(--color-system-blue) hover:underline cursor-pointer"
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
                  className="text-[11px] text-(--color-text-2) hover:text-(--color-text) underline underline-offset-2 cursor-pointer"
                >
                  Cloud API: {cloudApiUrl.replace(/^https?:\/\//, '')}
                </button>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
