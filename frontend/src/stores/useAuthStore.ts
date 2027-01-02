import { create } from 'zustand';
import { DEFAULT_VERIFIED_SIGNUP_BONUS, type CloudUser } from '../../../shared';
import { apiService, registerAuthBridge } from '../services/api';
import { useToastStore } from './useToastStore';
import {
  IS_DESKTOP_TARGET,
  getStoredDesktopRefreshToken,
  isLocalEngineActive,
} from '../config/runtime';

interface AuthState {
  user: CloudUser | null;
  accessToken: string | null;
  initialized: boolean;
  isSubmitting: boolean;

  bootstrapSession: () => Promise<void>;
  refreshSession: () => Promise<string | null>;
  signup: (email: string, password: string, turnstileToken?: string) => Promise<{
    user: CloudUser;
    verificationEmailSent: boolean;
  }>;
  login: (email: string, password: string, turnstileToken?: string) => Promise<CloudUser>;
  verifyEmail: (token: string) => Promise<{ user: CloudUser; grantedBonusChars: number }>;
  resendVerification: (email?: string, turnstileToken?: string) => Promise<string>;
  forgotPassword: (email: string, turnstileToken?: string) => Promise<string>;
  resetPassword: (token: string, newPassword: string) => Promise<string>;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

// Deduplicates parallel /auth/refresh calls (prevents StrictMode or simultaneous 401 rotation conflicts)
let inflightRefreshPromise: Promise<string | null> | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: null,
  initialized: isLocalEngineActive(),
  isSubmitting: false,

  refreshSession: async () => {
    if (isLocalEngineActive()) return null;
    if (IS_DESKTOP_TARGET && !getStoredDesktopRefreshToken()) {
      set({
        user: null,
        accessToken: null,
        initialized: true,
      });
      return null;
    }
    if (inflightRefreshPromise) return inflightRefreshPromise;

    inflightRefreshPromise = (async () => {
      try {
        const res = await apiService.authRefresh();
        set({
          user: res.user,
          accessToken: res.access_token,
          initialized: true,
        });
        return res.access_token;
      } catch {
        // Two tabs can race the single-use refresh token: the loser gets a rotation conflict even
        // though the browser cookie was just updated by the winner. One short retry picks up the
        // new cookie instead of signing the user out mid-session.
        await new Promise((resolve) => setTimeout(resolve, 800));
        try {
          const retried = await apiService.authRefresh();
          set({
            user: retried.user,
            accessToken: retried.access_token,
            initialized: true,
          });
          return retried.access_token;
        } catch {
          set({
            user: null,
            accessToken: null,
            initialized: true,
          });
          return null;
        }
      } finally {
        inflightRefreshPromise = null;
      }
    })();

    return inflightRefreshPromise;
  },

  bootstrapSession: async () => {
    if (isLocalEngineActive() || get().initialized) return;
    await get().refreshSession();
  },

  signup: async (email, password, turnstileToken) => {
    set({ isSubmitting: true });
    try {
      const res = await apiService.authSignup({
        email,
        password,
        turnstile_token: turnstileToken,
      });
      set({
        user: res.user,
        accessToken: res.access_token,
        initialized: true,
        isSubmitting: false,
      });
      useToastStore.getState().showToast({
        type: 'success',
        title: 'Account created',
        message: `Check your email inbox for the verification link to unlock ${DEFAULT_VERIFIED_SIGNUP_BONUS.toLocaleString()} free starter credits.`,
      });
      return {
        user: res.user,
        verificationEmailSent: Boolean(res.verification_email_sent),
      };
    } catch (err) {
      set({ isSubmitting: false });
      useToastStore.getState().showToast({
        type: 'error',
        title: 'Sign up failed',
        message: err instanceof Error ? err.message : 'Unable to create account.',
      });
      throw err;
    }
  },

  login: async (email, password, turnstileToken) => {
    set({ isSubmitting: true });
    try {
      const res = await apiService.authLogin({
        email,
        password,
        turnstile_token: turnstileToken,
      });
      set({
        user: res.user,
        accessToken: res.access_token,
        initialized: true,
        isSubmitting: false,
      });
      useToastStore.getState().showToast({
        type: 'success',
        title: 'Signed in',
        message: `Welcome back, ${res.user.email}.`,
      });
      return res.user;
    } catch (err) {
      set({ isSubmitting: false });
      useToastStore.getState().showToast({
        type: 'error',
        title: 'Sign in failed',
        message: err instanceof Error ? err.message : 'Invalid credentials.',
      });
      throw err;
    }
  },

  verifyEmail: async (token) => {
    set({ isSubmitting: true });
    try {
      const res = await apiService.authVerifyEmail(token);
      set((state) => ({
        user: res.user,
        accessToken: state.accessToken,
        initialized: true,
        isSubmitting: false,
      }));
      useToastStore.getState().showToast({
        type: 'success',
        title: 'Email verified',
        message:
          res.granted_bonus_chars > 0
            ? `${res.granted_bonus_chars.toLocaleString()} starter credits added to your balance.`
            : 'Your email verification is confirmed.',
      });
      return {
        user: res.user,
        grantedBonusChars: res.granted_bonus_chars,
      };
    } catch (err) {
      set({ isSubmitting: false });
      useToastStore.getState().showToast({
        type: 'error',
        title: 'Verification failed',
        message: err instanceof Error ? err.message : 'Verification link is invalid or expired.',
      });
      throw err;
    }
  },

  resendVerification: async (email, turnstileToken) => {
    set({ isSubmitting: true });
    try {
      const res = await apiService.authResendVerification({
        email,
        turnstile_token: turnstileToken,
      });
      set({ isSubmitting: false });
      useToastStore.getState().showToast({
        type: 'info',
        title: 'Verification email sent',
        message: res.message,
      });
      return res.message;
    } catch (err) {
      set({ isSubmitting: false });
      useToastStore.getState().showToast({
        type: 'error',
        title: 'Could not resend email',
        message: err instanceof Error ? err.message : 'Please wait a moment and try again.',
      });
      throw err;
    }
  },

  forgotPassword: async (email, turnstileToken) => {
    set({ isSubmitting: true });
    try {
      const res = await apiService.authForgotPassword({
        email,
        turnstile_token: turnstileToken,
      });
      set({ isSubmitting: false });
      useToastStore.getState().showToast({
        type: 'info',
        title: 'Reset email dispatched',
        message: res.message,
      });
      return res.message;
    } catch (err) {
      set({ isSubmitting: false });
      useToastStore.getState().showToast({
        type: 'error',
        title: 'Reset request failed',
        message: err instanceof Error ? err.message : 'Unable to process request.',
      });
      throw err;
    }
  },

  resetPassword: async (token, newPassword) => {
    set({ isSubmitting: true });
    try {
      const res = await apiService.authResetPassword({
        token,
        new_password: newPassword,
      });
      set({
        user: null,
        accessToken: null,
        isSubmitting: false,
      });
      useToastStore.getState().showToast({
        type: 'success',
        title: 'Password updated',
        message: 'Sign in with your new password.',
      });
      return res.message;
    } catch (err) {
      set({ isSubmitting: false });
      useToastStore.getState().showToast({
        type: 'error',
        title: 'Password reset failed',
        message: err instanceof Error ? err.message : 'Reset token is invalid or expired.',
      });
      throw err;
    }
  },

  refreshUser: async () => {
    if (isLocalEngineActive() || !get().accessToken) return;
    try {
      const { user } = await apiService.authMe();
      set({ user });
    } catch {
      // Handled silently; protected routes enforce auth state
    }
  },

  logout: async () => {
    try {
      await apiService.authLogout();
    } catch {
      // Clear local session regardless of network hiccup
    }
    set({
      user: null,
      accessToken: null,
      initialized: true,
    });
    useToastStore.getState().showToast({
      type: 'info',
      title: 'Signed out',
      message: 'Your session has ended.',
    });
  },
}));

registerAuthBridge({
  getToken: () => useAuthStore.getState().accessToken,
  refreshAccessToken: () => useAuthStore.getState().refreshSession(),
});
