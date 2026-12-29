import React, { useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Sparkles, X } from 'lucide-react';
import { useTourStore } from '../../stores/useTourStore';

interface TourStep {
  id: string;
  title: string;
  body: string;
  target?: string;
  fallbackTarget?: string;
  hint?: string;
}

const TOUR_STEPS: readonly TourStep[] = [
  {
    id: 'mode',
    title: 'Pick how you want to sound',
    body: 'Voice Clone uses a short clip of an authorized speaker. Preset Voices gives you nine studio speakers instantly. Voice Design mints a voice from a plain-English description.',
    target: '[data-tour="mode-tabs"]',
    hint: 'Switch modes any time — your script stays put.',
  },
  {
    id: 'voice',
    title: 'Choose or clone a voice',
    body: 'Preview a preset or one of your cloned voices with the play button. To clone, upload or record 3–30 seconds of speech and confirm consent.',
    target: '[data-tour="voice-card"]',
    hint: 'Presets need no upload. Cloned voices appear in your library.',
  },
  {
    id: 'script',
    title: 'Write your script',
    body: 'Paste up to 2,500 characters, add optional emotion direction, and watch the live credit estimate. Press Ctrl + Enter to generate.',
    target: '[data-tour="script-editor"]',
    hint: '1 credit = 1 character. Failed jobs refund automatically.',
  },
  {
    id: 'generate',
    title: 'Generate your take',
    body: 'Hit Generate and Voicey renders your speech. The take lands in the player dock where you can scrub, re-roll, and export WAV, MP3, or FLAC.',
    target: '#generate-btn',
    hint: 'Every completed take is also saved to History.',
  },
  {
    id: 'topup',
    title: 'Top up credits when you need more',
    body: 'Open the credit pill to pick a pack, currency (NGN or USD), and payment gateway. Credits never expire and are only spent on completed synthesis.',
    target: '[data-tour="topup-pill"]',
    hint: 'Billing history and receipts live in Settings → Billing.',
  },
  {
    id: 'settings',
    title: 'History, settings, and this tour',
    body: 'History keeps every take for replay and export. Settings controls your theme, default export format, and billing. Replay this tour any time from Settings → General.',
    target: '[data-tour="nav-settings"]',
    fallbackTarget: '[data-tour="nav-more"]',
    hint: 'On mobile, Settings lives under More in the bottom bar.',
  },
];

const SPOTLIGHT_PAD = 8;

function isRendered(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  const style = window.getComputedStyle(el);
  return (
    r.width > 8 &&
    r.height > 8 &&
    style.visibility !== 'hidden' &&
    style.display !== 'none' &&
    r.bottom > 0 &&
    r.top < window.innerHeight
  );
}

function resolveTarget(step: TourStep): HTMLElement | null {
  const candidates = [step.target, step.fallbackTarget].filter(Boolean) as string[];
  for (const selector of candidates) {
    const el = document.querySelector<HTMLElement>(selector);
    if (el && isRendered(el)) return el;
  }
  return null;
}

let autoStartScheduled = false;

export const StudioTour: React.FC = () => {
  const { active, stepIndex, startTour, nextStep, prevStep, closeTour } = useTourStore();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const spotlightRef = useRef<HTMLDivElement | null>(null);
  const tipRef = useRef<HTMLDivElement | null>(null);
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);
  const currentStepRef = useRef<TourStep | null>(null);

  const totalSteps = TOUR_STEPS.length;
  const safeIndex = Math.min(Math.max(0, stepIndex), totalSteps - 1);
  const step = TOUR_STEPS[safeIndex]!;

  useEffect(() => {
    currentStepRef.current = step;
  }, [step]);

  // First-visit auto start (once per browser). The timer is intentionally not cancelled on
  // StrictMode's simulated unmount; the callback checks that the Studio is still mounted.
  useEffect(() => {
    if (autoStartScheduled) return;
    autoStartScheduled = true;
    if (useTourStore.getState().active) return;
    try {
      if (window.localStorage.getItem('voicey_studio_tour_v1') === 'done') return;
    } catch {
      return;
    }
    window.setTimeout(() => {
      if (useTourStore.getState().active) return;
      if (!document.querySelector('[data-tour="voice-card"]')) return;
      startTour();
    }, 700);
  }, [startTour]);

  const isLastStep = safeIndex >= totalSteps - 1;

  const handleNext = useCallback(() => {
    if (isLastStep) {
      closeTour();
    } else {
      nextStep();
    }
  }, [closeTour, isLastStep, nextStep]);

  const handlePrev = useCallback(() => {
    if (safeIndex > 0) prevStep();
  }, [prevStep, safeIndex]);

  // Keyboard shortcuts while the tour is open.
  useEffect(() => {
    if (!active) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeTour();
      } else if (event.key === 'ArrowRight' || event.key === 'Enter') {
        if (event.target instanceof HTMLElement && event.target.closest('button') && event.key === 'Enter') {
          return;
        }
        event.preventDefault();
        handleNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handlePrev();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [active, closeTour, handleNext, handlePrev]);

  // Scroll the target into view and move focus into the tour card on each step.
  useEffect(() => {
    if (!active) return undefined;
    const target = step.target ? document.querySelector<HTMLElement>(step.target) : null;
    const resolved = target && isRendered(target) ? target : resolveTarget(step);
    if (resolved) {
      const rect = resolved.getBoundingClientRect();
      const fullyVisible = rect.top >= 0 && rect.bottom <= window.innerHeight;
      if (!fullyVisible) {
        resolved.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'auto' });
      }
    }
    const focusTimer = window.setTimeout(() => {
      nextBtnRef.current?.focus({ preventScroll: true });
    }, 40);
    return () => window.clearTimeout(focusTimer);
  }, [active, step]);

  // Animate the spotlight + card between steps, but disable transitions while the user scrolls
  // (or the tour auto-scrolls a target into view) so they track the target without lagging.
  useEffect(() => {
    if (!active) return undefined;
    const root = rootRef.current;
    if (!root) return undefined;
    let releaseTimer = 0;

    const suppress = () => {
      root.classList.add('voicey-tour-no-anim');
      window.clearTimeout(releaseTimer);
      releaseTimer = window.setTimeout(() => {
        root.classList.remove('voicey-tour-no-anim');
      }, 150);
    };

    // Start suppressed so the initial placement doesn't slide in from the previous step.
    root.classList.add('voicey-tour-no-anim');
    releaseTimer = window.setTimeout(() => {
      root.classList.remove('voicey-tour-no-anim');
    }, 90);

    window.addEventListener('scroll', suppress, true);
    window.addEventListener('resize', suppress);
    return () => {
      window.clearTimeout(releaseTimer);
      window.removeEventListener('scroll', suppress, true);
      window.removeEventListener('resize', suppress);
    };
  }, [active, safeIndex]);

  // Track the target rect and place the spotlight + tooltip without React re-renders.
  useEffect(() => {
    if (!active) return undefined;
    let raf = 0;

    const place = () => {
      raf = window.requestAnimationFrame(place);
      const root = rootRef.current;
      const spot = spotlightRef.current;
      const tip = tipRef.current;
      if (!root || !spot || !tip) return;

      const current = currentStepRef.current;
      const selector = current?.target;
      const el = selector ? document.querySelector<HTMLElement>(selector) : null;
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      let rect: DOMRect | null = null;
      if (el && isRendered(el)) {
        rect = el.getBoundingClientRect();
      } else {
        const fallback = current ? resolveTarget(current) : null;
        if (fallback) rect = fallback.getBoundingClientRect();
      }

      const tipWidth = Math.min(352, vw - 24);
      const tipHeight = tip.offsetHeight || 200;

      if (rect) {
        const left = Math.max(4, rect.left - SPOTLIGHT_PAD);
        const top = Math.max(4, rect.top - SPOTLIGHT_PAD);
        const width = Math.min(vw - left - 4, rect.width + SPOTLIGHT_PAD * 2);
        const height = Math.min(vh - top - 4, rect.height + SPOTLIGHT_PAD * 2);
        spot.style.opacity = '1';
        spot.style.transform = `translate3d(${left}px, ${top}px, 0)`;
        spot.style.width = `${width}px`;
        spot.style.height = `${height}px`;

        const gap = 14;
        const spaceBelow = vh - (top + height);
        const placeBelow = spaceBelow >= tipHeight + gap || spaceBelow >= (top - gap);
        let tipTop = placeBelow ? top + height + gap : top - tipHeight - gap;
        tipTop = Math.max(12, Math.min(vh - tipHeight - 12, tipTop));
        const anchorCenter = left + width / 2;
        const tipLeft = Math.max(12, Math.min(vw - tipWidth - 12, anchorCenter - tipWidth / 2));
        tip.style.width = `${tipWidth}px`;
        tip.style.transform = `translate3d(${tipLeft}px, ${tipTop}px, 0)`;
      } else {
        spot.style.opacity = '0';
        const tipLeft = Math.max(12, (vw - tipWidth) / 2);
        const tipTop = Math.max(12, (vh - tipHeight) / 2);
        tip.style.width = `${tipWidth}px`;
        tip.style.transform = `translate3d(${tipLeft}px, ${tipTop}px, 0)`;
      }
    };

    raf = window.requestAnimationFrame(place);
    return () => window.cancelAnimationFrame(raf);
  }, [active, safeIndex]);

  if (!active || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={rootRef}
      className="fixed inset-0 z-[80] voicey-tour-root"
      role="dialog"
      aria-modal="true"
      aria-labelledby="studio-tour-title"
      aria-describedby="studio-tour-body"
    >
      <div
        ref={spotlightRef}
        aria-hidden="true"
        className="voicey-tour-spotlight"
      />

      <div ref={tipRef} className="voicey-tour-card voicey-glass-popover rounded-[20px] p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-full bg-(--color-primary-soft) border border-(--color-system-blue)/30 text-(--color-system-blue) inline-flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
            <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.14em] text-(--color-text-tertiary)">
              Studio tour · {safeIndex + 1}/{totalSteps}
            </span>
          </div>
          <button
            type="button"
            onClick={closeTour}
            aria-label="Skip studio tour"
            className="voicey-glass-pill w-7 h-7 rounded-full inline-flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <h3
          id="studio-tour-title"
          className="mt-3 text-[15px] font-semibold tracking-[-0.015em] text-(--color-text)"
        >
          {step.title}
        </h3>
        <p id="studio-tour-body" className="mt-1.5 text-[12.5px] leading-relaxed text-(--color-text-2)">
          {step.body}
        </p>
        {step.hint && (
          <p className="mt-2 text-[11.5px] leading-snug text-(--color-text-3)">{step.hint}</p>
        )}

        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {TOUR_STEPS.map((item, idx) => (
              <span
                key={item.id}
                className={[
                  'h-1.5 rounded-full transition-all',
                  idx === safeIndex
                    ? 'w-4 bg-(--color-system-blue)'
                    : idx < safeIndex
                      ? 'w-1.5 bg-(--color-system-blue)/45'
                      : 'w-1.5 bg-(--color-border-strong)',
                ].join(' ')}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {safeIndex > 0 ? (
              <button
                type="button"
                onClick={handlePrev}
                className="voicey-btn-tonal voicey-pressable voicey-focus-ring h-8 rounded-full px-3 text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={closeTour}
                className="voicey-focus-ring h-8 rounded-full px-2.5 text-[12px] font-medium text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer"
              >
                Skip
              </button>
            )}
            <button
              ref={nextBtnRef}
              type="button"
              onClick={handleNext}
              className="voicey-btn-accent voicey-pressable voicey-focus-ring h-8 rounded-full px-3.5 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{isLastStep ? 'Finish' : 'Next'}</span>
              {!isLastStep && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
