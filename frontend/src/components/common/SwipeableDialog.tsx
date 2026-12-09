import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  animate,
  useDragControls,
  useMotionValue,
  useTransform,
  type PanInfo,
} from 'motion/react';
import * as m from 'motion/react-m';

interface SwipeableDialogProps {
  isOpen: boolean;
  onClose: () => void;
  disableClose?: boolean;
  maxWidthClass?: string;
  panelClassName?: string;
  role?: 'dialog' | 'alertdialog';
  ariaLabelledBy: string;
  ariaDescribedBy?: string;
  children: React.ReactNode;
}

const SwipeableDialogFrame: React.FC<Omit<SwipeableDialogProps, 'isOpen'>> = ({
  onClose,
  disableClose = false,
  maxWidthClass = 'max-w-lg',
  panelClassName = 'voicey-glass-card rounded-t-3xl sm:rounded-3xl p-5 sm:p-6',
  role = 'dialog',
  ariaLabelledBy,
  ariaDescribedBy,
  children,
}) => {
  const dragControls = useDragControls();
  const dragY = useMotionValue(0);
  const backdropFade = useTransform(dragY, [0, 280], [1, 0]);

  const isMobileSheet =
    typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !disableClose) {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [disableClose, onClose]);

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (!isMobileSheet) return;
    const passedDistance = info.offset.y > 105;
    const passedVelocity = info.velocity.y > 480;

    if (!disableClose && (passedDistance || passedVelocity)) {
      onClose();
      return;
    }

    void animate(dragY, 0, {
      type: 'spring',
      duration: 0.35,
      bounce: 0.16,
      velocity: info.velocity.y,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ paddingBottom: 'max(0px, env(safe-area-inset-bottom))' }}
    >
      {/* Linked Backdrop Layer */}
      <m.div
        aria-hidden="true"
        style={{ opacity: backdropFade }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
        onClick={() => {
          if (!disableClose) onClose();
        }}
        className="fixed inset-0 bg-black/55 backdrop-blur-xs"
      />

      {/* Responsive Modal / Mobile Bottom Sheet */}
      <m.div
        role={role}
        aria-modal="true"
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        drag={isMobileSheet ? 'y' : false}
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0 }}
        dragElastic={{ top: 0.06, bottom: 0.26 }}
        dragMomentum={false}
        onDragEnd={handleDragEnd}
        style={isMobileSheet ? { y: dragY } : undefined}
        initial={isMobileSheet ? { y: '100%', opacity: 0.9 } : { scale: 0.96, opacity: 0, y: 8 }}
        animate={isMobileSheet ? { y: 0, opacity: 1 } : { scale: 1, opacity: 1, y: 0 }}
        exit={
          isMobileSheet
            ? { y: '100%', opacity: 0.85, transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] } }
            : { scale: 0.97, opacity: 0, transition: { duration: 0.16, ease: [0.23, 1, 0.32, 1] } }
        }
        transition={
          isMobileSheet
            ? { type: 'spring', duration: 0.38, bounce: 0 }
            : { type: 'spring', duration: 0.26, bounce: 0 }
        }
        className={[
          'relative z-10 w-full max-h-[92dvh] overflow-y-auto overscroll-contain',
          maxWidthClass,
          panelClassName,
        ].join(' ')}
      >
        {/* Mobile Thumb-Friendly Drag Pill Handle (>=44px invisible hitbox) */}
        <div
          onPointerDown={(e) => {
            if (isMobileSheet) dragControls.start(e);
          }}
          style={{ touchAction: 'none' }}
          aria-hidden="true"
          className="sm:hidden -mt-2 mb-2 py-2.5 flex items-center justify-center cursor-grab active:cursor-grabbing select-none"
        >
          <span className="w-10 h-1 rounded-full bg-(--color-border-strong)" />
        </div>

        {children}
      </m.div>
    </div>
  );
};

export const SwipeableDialog: React.FC<SwipeableDialogProps> = ({ isOpen, ...props }) => {
  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && <SwipeableDialogFrame key="swipeable-dialog" {...props} />}
    </AnimatePresence>,
    document.body
  );
};
