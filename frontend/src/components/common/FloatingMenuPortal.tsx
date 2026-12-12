import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface FloatingMenuPortalProps {
  open: boolean;
  anchorRef: React.RefObject<HTMLElement | null>;
  onClose: () => void;
  align?: 'left' | 'right';
  matchTriggerWidth?: boolean;
  minWidth?: number;
  maxWidth?: number;
  className?: string;
  children: React.ReactNode;
}

interface PopoverCoords {
  left: number;
  top?: number;
  bottom?: number;
  width?: number;
  maxHeight: number;
}

export const FloatingMenuPortal: React.FC<FloatingMenuPortalProps> = ({
  open,
  anchorRef,
  onClose,
  align = 'left',
  matchTriggerWidth = false,
  minWidth = 190,
  maxWidth = 340,
  className = '',
  children,
}) => {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const computeCoords = useCallback((): PopoverCoords | null => {
    const anchor = anchorRef.current;
    if (!anchor) return null;

    const rect = anchor.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;
    const gap = 8;

    const width = matchTriggerWidth
      ? Math.min(vw - margin * 2, Math.max(rect.width, minWidth))
      : undefined;

    const estWidth = width ?? Math.min(maxWidth, vw - margin * 2);
    let left = align === 'right' ? rect.right - estWidth : rect.left;
    left = Math.max(margin, Math.min(left, vw - estWidth - margin));

    const spaceBelow = vh - rect.bottom - margin - gap;
    const spaceAbove = rect.top - margin - gap;
    const openAbove = spaceBelow < 210 && spaceAbove > spaceBelow;

    if (openAbove) {
      return {
        left,
        bottom: vh - rect.top + gap,
        width,
        maxHeight: Math.max(150, Math.min(280, spaceAbove)),
      };
    }

    return {
      left,
      top: rect.bottom + gap,
      width,
      maxHeight: Math.max(150, Math.min(280, spaceBelow)),
    };
  }, [align, anchorRef, matchTriggerWidth, maxWidth, minWidth]);

  useEffect(() => {
    if (open) {
      const rafMount = window.requestAnimationFrame(() => {
        setCoords(computeCoords());
        setMounted(true);
        window.requestAnimationFrame(() => setVisible(true));
      });
      return () => window.cancelAnimationFrame(rafMount);
    }

    const rafHide = window.requestAnimationFrame(() => {
      setVisible(false);
    });
    const timer = window.setTimeout(() => {
      setMounted(false);
    }, 150);

    return () => {
      window.cancelAnimationFrame(rafHide);
      window.clearTimeout(timer);
    };
  }, [open, computeCoords]);

  useEffect(() => {
    if (!open) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    const handleReposition = (e: Event) => {
      if (e.type === 'scroll' && menuRef.current?.contains(e.target as Node)) {
        return;
      }
      setCoords(computeCoords());
    };

    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, computeCoords]);

  if (!mounted || !coords || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <>
      {/* Smooth page-wide focus blur backdrop */}
      <div
        aria-hidden="true"
        onClick={() => onCloseRef.current()}
        className="fixed inset-0 z-90 transition-all duration-150 ease-out"
        style={{
          backgroundColor: visible ? 'var(--backdrop-scrim)' : 'transparent',
          backdropFilter: visible ? 'blur(7px)' : 'blur(0px)',
          WebkitBackdropFilter: visible ? 'blur(7px)' : 'blur(0px)',
          opacity: visible ? 1 : 0,
        }}
      />

      {/* High-legibility frosted glass dropdown menu */}
      <div
        ref={menuRef}
        style={{
          left: `${coords.left}px`,
          ...(coords.top !== undefined ? { top: `${coords.top}px` } : {}),
          ...(coords.bottom !== undefined ? { bottom: `${coords.bottom}px` } : {}),
          ...(coords.width !== undefined ? { width: `${coords.width}px` } : {}),
          maxHeight: `${coords.maxHeight}px`,
          minWidth: `${minWidth}px`,
          maxWidth: `min(${maxWidth}px, calc(100vw - 24px))`,
          transformOrigin: coords.bottom !== undefined ? 'bottom center' : 'top center',
          opacity: visible ? 1 : 0,
          transform: visible ? 'scale(1) translateY(0)' : 'scale(0.97) translateY(-4px)',
        }}
        className={[
          'fixed z-91 voicey-glass-popover rounded-[18px] p-1.5 overflow-y-auto no-scrollbar transition-all duration-150 ease-out',
          className,
        ].join(' ')}
      >
        {children}
      </div>
    </>,
    document.body
  );
};
