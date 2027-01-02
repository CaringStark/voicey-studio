import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import { X, type LucideIcon } from 'lucide-react';

interface AdminSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  children: React.ReactNode;
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 640px)').matches : true
  );

  useEffect(() => {
    const media = window.matchMedia('(min-width: 640px)');
    const onChange = () => setIsDesktop(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

export const AdminSheet: React.FC<AdminSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  icon: Icon,
  children,
}) => {
  const isDesktop = useIsDesktop();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  const sheetEase: [number, number, number, number] = [0.32, 0.72, 0, 1];
  const sheetInitial = isDesktop ? { x: '100%' } : { y: '100%' };
  const sheetAnimate = isDesktop ? { x: 0 } : { y: 0 };
  const sheetExit = reduceMotion
    ? { opacity: 0, transition: { duration: 0.01 } }
    : isDesktop
      ? { x: '100%', transition: { duration: 0.28, ease: sheetEase } }
      : { y: '100%', transition: { duration: 0.24, ease: sheetEase } };
  const sheetTransition = reduceMotion
    ? { duration: 0.01 }
    : isDesktop
      ? { type: 'spring' as const, duration: 0.34, bounce: 0 }
      : { type: 'spring' as const, duration: 0.4, bounce: 0 };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-end sm:items-stretch"
          style={{ paddingBottom: 'max(0px, env(safe-area-inset-bottom))' }}
        >
          <m.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0.01 : 0.2, ease: [0.23, 1, 0.32, 1] }}
            onClick={onClose}
            className="voicey-dialog-scrim fixed inset-0"
          />

          <m.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-sheet-title"
            initial={reduceMotion ? { opacity: 0 } : sheetInitial}
            animate={reduceMotion ? { opacity: 1 } : sheetAnimate}
            exit={sheetExit}
            transition={sheetTransition}
            className="voicey-dialog-surface relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl sm:h-full sm:max-h-none sm:w-[min(560px,100vw)] sm:rounded-l-[26px] sm:rounded-tr-none"
          >
            <div className="flex items-start justify-between gap-3 border-b border-(--color-border)/60 px-5 pb-4 pt-4 sm:px-6 sm:pt-5">
              <div className="flex min-w-0 items-start gap-3">
                {Icon && (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-(--color-primary-soft) text-(--color-system-blue)">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0">
                  <h3
                    id="admin-sheet-title"
                    className="truncate text-sm font-semibold text-(--color-text)"
                  >
                    {title}
                  </h3>
                  {subtitle && (
                    <p className="mt-0.5 truncate text-xs text-(--color-text-secondary)">{subtitle}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close panel"
                className="voicey-glass-pill voicey-pressable voicey-focus-ring flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--color-text-secondary) hover:text-(--color-text)"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6 sm:py-5">
              {children}
            </div>
          </m.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
