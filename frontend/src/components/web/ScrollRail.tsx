import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface ScrollRailProps {
  ariaLabel: string;
  children: React.ReactNode;
  className?: string;
  trackClassName?: string;
  maskRight?: boolean;
  snap?: boolean;
  stepPx?: number;
}

/**
 * Horizontal 1:1 pointer-drag rail with desktop-only arrow controls and click suppression
 * after drag so interactive cards inside the rail never fire unintentionally.
 */
export const ScrollRail: React.FC<ScrollRailProps> = ({
  ariaLabel,
  children,
  className = '',
  trackClassName = '',
  maskRight = false,
  snap = false,
  stepPx = 360,
}) => {
  const railRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startScrollLeft: 0,
    pointerId: -1,
  });

  const [dragging, setDragging] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const syncBounds = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    syncBounds();
    const el = railRef.current;
    if (!el) return;
    const ro = new ResizeObserver(syncBounds);
    ro.observe(el);
    return () => ro.disconnect();
  }, [syncBounds]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = railRef.current;
    if (!el) return;

    dragStateRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      pointerId: e.pointerId,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const el = railRef.current;
    if (!drag.active || !el) return;

    const dx = e.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) > 5) {
      drag.moved = true;
      setDragging(true);
      try {
        el.setPointerCapture(drag.pointerId);
      } catch {
        // Ignore capture failures when pointer has already left the window.
      }
    }

    if (drag.moved) {
      el.scrollLeft = drag.startScrollLeft - dx;
    }
  };

  const endDrag = () => {
    const drag = dragStateRef.current;
    const el = railRef.current;
    if (!drag.active) return;

    if (drag.moved && el) {
      try {
        el.releasePointerCapture(drag.pointerId);
      } catch {
        // Ignore release failures when capture was dropped by the browser.
      }
    }

    const wasMoved = drag.moved;
    drag.active = false;
    setDragging(false);

    if (wasMoved) {
      // Keep moved true through the synchronous click event that follows pointerup.
      window.setTimeout(() => {
        dragStateRef.current.moved = false;
      }, 0);
    }
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragStateRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const scrollByDir = (dir: -1 | 1) => {
    railRef.current?.scrollBy({ left: dir * stepPx, behavior: 'smooth' });
  };

  return (
    <div className={['voicey-rail-wrap', className].join(' ')}>
      <button
        type="button"
        aria-label={`Scroll ${ariaLabel} left`}
        disabled={!canScrollLeft}
        onClick={() => scrollByDir(-1)}
        className="voicey-rail-arrow left-1.5 voicey-focus-ring"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      <div
        ref={railRef}
        role="list"
        aria-label={ariaLabel}
        onScroll={syncBounds}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={handleClickCapture}
        className={[
          'voicey-rail',
          dragging ? 'voicey-rail-dragging' : '',
          maskRight ? 'voicey-rail-mask-right' : '',
          snap ? 'snap-x snap-mandatory' : '',
          trackClassName,
        ].join(' ')}
      >
        {children}
      </div>

      <button
        type="button"
        aria-label={`Scroll ${ariaLabel} right`}
        disabled={!canScrollRight}
        onClick={() => scrollByDir(1)}
        className="voicey-rail-arrow right-1.5 voicey-focus-ring"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
};
