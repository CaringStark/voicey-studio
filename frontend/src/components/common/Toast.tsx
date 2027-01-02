import React from 'react';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useToastStore } from '../../stores/useToastStore';

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useToastStore();
  const reduceMotion = useReducedMotion();

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed bottom-20 right-4 left-4 sm:left-auto md:bottom-6 md:right-6 z-50 flex flex-col items-end gap-2.5 pointer-events-none"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const isSuccess = toast.type === 'success';
          const isError = toast.type === 'error';

          return (
            <m.div
              key={toast.id}
              layout={!reduceMotion}
              role={isError ? 'alert' : 'status'}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.96 }}
              animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 24, scale: 0.97 }}
              transition={
                reduceMotion
                  ? { duration: 0.01 }
                  : { type: 'spring', duration: 0.3, bounce: 0.18 }
              }
              className="pointer-events-auto voicey-glass-card flex items-start gap-3 p-3.5 rounded-2xl max-w-sm w-full"
            >
              {/* Icon */}
              <div className="shrink-0 mt-0.5">
                {isSuccess && <CheckCircle2 className="w-4 h-4 text-(--color-success)" />}
                {isError && <AlertCircle className="w-4 h-4 text-(--color-danger)" />}
                {!isSuccess && !isError && <Info className="w-4 h-4 text-(--color-primary)" />}
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0 text-xs">
                <h5 className="font-bold text-(--color-text) leading-tight">{toast.title}</h5>
                {toast.message && (
                  <p className="text-(--color-text-secondary) mt-0.5 leading-snug wrap-break-word">
                    {toast.message}
                  </p>
                )}
              </div>

              {/* Close Button */}
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                aria-label="Dismiss notification"
                className="voicey-pressable voicey-focus-ring text-(--color-text-tertiary) hover:text-(--color-text) shrink-0 p-1 rounded-md hover:bg-(--color-surface-muted) transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </m.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
