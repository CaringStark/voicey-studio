import { create } from 'zustand';
import type {
  BillingPackagesResponse,
  CreateCheckoutRequest,
  CreateCheckoutResponse,
  CreditLedgerEntry,
  PaymentRecord,
} from '../../../shared';
import { isLocalEngineActive } from '../config/runtime';
import { apiService } from '../services/api';
import { useAuthStore } from './useAuthStore';
import { useToastStore } from './useToastStore';

export type TopUpModalStep = 'pack' | 'gateway';

export interface TopUpModalNotice {
  type: 'error' | 'info' | 'success';
  message: string;
}

interface BillingState {
  isTopUpOpen: boolean;
  modalStep: TopUpModalStep;
  modalNotice: TopUpModalNotice | null;
  preselectedPackId: string;
  catalog: BillingPackagesResponse | null;
  payments: PaymentRecord[];
  ledger: CreditLedgerEntry[];
  activePayment: PaymentRecord | null;
  activeSandboxMode: boolean;

  isLoadingCatalog: boolean;
  isLoadingHistory: boolean;
  isCreatingCheckout: boolean;
  isVerifyingPayment: boolean;

  openTopUp: (packId?: string) => void;
  closeTopUp: () => void;
  setModalStep: (step: TopUpModalStep) => void;
  setModalNotice: (notice: TopUpModalNotice | null) => void;
  clearActivePayment: () => void;
  loadCatalog: () => Promise<BillingPackagesResponse | null>;
  loadBillingHistory: () => Promise<void>;
  startCheckout: (req: CreateCheckoutRequest) => Promise<CreateCheckoutResponse>;
  syncPayment: (
    paymentId: string,
    verifyNow?: boolean
  ) => Promise<{
    payment: PaymentRecord;
    character_balance: number;
    verified_just_now: boolean;
  }>;
}

export const useBillingStore = create<BillingState>((set, get) => ({
  isTopUpOpen: false,
  modalStep: 'pack',
  modalNotice: null,
  preselectedPackId: 'creator_monthly',
  catalog: null,
  payments: [],
  ledger: [],
  activePayment: null,
  activeSandboxMode: false,

  isLoadingCatalog: false,
  isLoadingHistory: false,
  isCreatingCheckout: false,
  isVerifyingPayment: false,

  openTopUp: (packId) => {
    if (isLocalEngineActive()) return;
    set((state) => ({
      isTopUpOpen: true,
      modalStep: 'pack',
      preselectedPackId: packId || state.preselectedPackId || 'creator_monthly',
    }));
    if (!get().catalog && !get().isLoadingCatalog) {
      void get().loadCatalog();
    }
  },

  closeTopUp: () => {
    set((state) => ({
      isTopUpOpen: false,
      modalNotice: null,
      modalStep: 'pack',
      activePayment:
        state.activePayment?.status === 'succeeded' ||
        state.activePayment?.status === 'failed' ||
        state.activePayment?.status === 'expired'
          ? null
          : state.activePayment,
    }));
  },

  setModalStep: (step) => set({ modalStep: step }),

  setModalNotice: (notice) => set({ modalNotice: notice }),

  clearActivePayment: () =>
    set({
      activePayment: null,
      modalStep: 'pack',
      modalNotice: null,
    }),

  loadCatalog: async () => {
    if (isLocalEngineActive()) return null;
    set({ isLoadingCatalog: true });
    try {
      const catalog = await apiService.getBillingPackages();
      set({ catalog, isLoadingCatalog: false });
      return catalog;
    } catch {
      set({ isLoadingCatalog: false });
      return null;
    }
  },

  loadBillingHistory: async () => {
    if (isLocalEngineActive() || !useAuthStore.getState().accessToken) return;
    set({ isLoadingHistory: true });
    try {
      const [paymentsRes, ledgerRes] = await Promise.all([
        apiService.getBillingPayments(25),
        apiService.getCreditLedger(30),
      ]);
      set({
        payments: paymentsRes.payments,
        ledger: ledgerRes.entries,
        isLoadingHistory: false,
      });
    } catch {
      set({ isLoadingHistory: false });
    }
  },

  startCheckout: async (req) => {
    set({ isCreatingCheckout: true, modalNotice: null });
    try {
      const res = await apiService.createBillingCheckout(req);
      set((state) => ({
        isCreatingCheckout: false,
        modalStep: 'pack',
        activePayment: res.payment,
        activeSandboxMode: res.sandbox_mode,
        payments: [res.payment, ...state.payments.filter((p) => p.id !== res.payment.id)],
      }));
      return res;
    } catch (err) {
      set({ isCreatingCheckout: false });
      throw err;
    }
  },

  syncPayment: async (paymentId, verifyNow = true) => {
    set({ isVerifyingPayment: true });
    try {
      const res = verifyNow
        ? await apiService.verifyBillingPayment(paymentId)
        : await apiService.getBillingPaymentStatus(paymentId, false);

      const isTerminalFailure = res.payment.status === 'failed' || res.payment.status === 'expired';

      set((state) => ({
        isVerifyingPayment: false,
        modalStep: isTerminalFailure ? 'pack' : state.modalStep,
        modalNotice: isTerminalFailure
          ? {
              type: 'error',
              message: `Transaction ${res.payment.status}. No credits were charged—choose a pack or payment method to try again.`,
            }
          : state.modalNotice,
        activePayment: isTerminalFailure
          ? null
          : state.activePayment?.id === paymentId
            ? res.payment
            : state.activePayment,
        payments: state.payments.some((p) => p.id === paymentId)
          ? state.payments.map((p) => (p.id === paymentId ? res.payment : p))
          : [res.payment, ...state.payments],
      }));

      if (res.payment.status === 'succeeded') {
        useAuthStore.setState((auth) => ({
          user: auth.user ? { ...auth.user, character_balance: res.character_balance } : null,
        }));
        void useAuthStore.getState().refreshUser();
        void get().loadBillingHistory();

        if (res.verified_just_now) {
          useToastStore.getState().showToast({
            type: 'success',
            title: 'Credits Added',
            message: `+${res.payment.characters_granted.toLocaleString()} credits verified (${res.payment.package_name}).`,
          });
        }
      } else if (isTerminalFailure) {
        void get().loadBillingHistory();
        useToastStore.getState().showToast({
          type: 'error',
          title: 'Payment Failed',
          message: `Transaction ${res.payment.status}. Returned to deposit page so you can retry.`,
        });
      }

      return res;
    } catch (err) {
      set({ isVerifyingPayment: false });
      throw err;
    }
  },
}));
