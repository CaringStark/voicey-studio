import React, { useRef } from 'react';
import * as m from 'motion/react-m';

export interface SegmentedPillOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

interface SegmentedPillProps<T extends string> {
  options: readonly SegmentedPillOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  layoutId?: string;
  className?: string;
  fullWidth?: boolean;
}

/**
 * Accessible radiogroup pill switch with roving tabindex and Arrow/Home/End keyboard handling.
 */
export function SegmentedPill<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  layoutId,
  className = '',
  fullWidth = false,
}: SegmentedPillProps<T>): React.ReactElement {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const count = options.length;
    if (count === 0) return;

    let nextIdx = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (idx + 1) % count;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (idx - 1 + count) % count;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = count - 1;
    }

    if (nextIdx === -1) return;
    e.preventDefault();
    const target = options[nextIdx];
    if (!target) return;
    onChange(target.value);
    refs.current[nextIdx]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={[
        'inline-flex items-center rounded-full p-[3px] bg-(--seg-track-bg)',
        fullWidth ? 'flex w-full' : '',
        className,
      ].join(' ')}
    >
      {options.map((opt, idx) => {
        const checked = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(opt.value)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={[
              'relative inline-flex h-7 items-center justify-center gap-1.5 rounded-full px-3 text-[12px] font-semibold transition-colors cursor-pointer voicey-focus-ring whitespace-nowrap',
              fullWidth ? 'flex-1' : '',
              checked
                ? 'text-(--color-text)'
                : 'text-(--color-text-2) hover:text-(--color-text)',
            ].join(' ')}
          >
            {checked && layoutId ? (
              <m.span
                layoutId={layoutId}
                transition={{ type: 'spring', bounce: 0, duration: 0.22 }}
                className="absolute inset-0 rounded-full bg-(--seg-active-bg)"
                style={{ boxShadow: 'var(--seg-active-shadow)' }}
              />
            ) : checked ? (
              <span
                className="absolute inset-0 rounded-full bg-(--seg-active-bg)"
                style={{ boxShadow: 'var(--seg-active-shadow)' }}
              />
            ) : null}
            {opt.icon && (
              <span className="relative z-10 inline-flex items-center" aria-hidden="true">
                {opt.icon}
              </span>
            )}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
