import React, { useState } from 'react';
import { useThemeStore } from '../../stores/useThemeStore';

interface BrandLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  variant?: 'wordmark' | 'badge' | 'mark';
  tone?: 'auto' | 'light' | 'dark';
  decorative?: boolean;
  className?: string;
}

const WORDMARK_SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  xs: 'h-5 w-auto',
  sm: 'h-6 w-auto',
  md: 'h-7 w-auto',
  lg: 'h-9 w-auto',
};

const WORDMARK_TEXT_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  xs: 'text-[17px]',
  sm: 'text-[20px]',
  md: 'text-[23px]',
  lg: 'text-[30px]',
};

const SQUARE_SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  xs: 'w-6 h-6',
  sm: 'w-8 h-8',
  md: 'w-9 h-9',
  lg: 'w-12 h-12',
};

const MicIGlyph: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 64 64"
    className={`${className} fill-[#0A84FF]`}
    aria-hidden="true"
  >
    <path
      fillRule="evenodd"
      d="M32 6c-4.4 0-8 3.6-8 8v7c0 4.4 3.6 8 8 8s8-3.6 8-8v-7c0-4.4-3.6-8-8-8Zm-8 7.5h4.8a1.3 1.3 0 0 1 0 2.6H24v-2.6Zm11.2 0H40v2.6h-4.8a1.3 1.3 0 0 1 0-2.6ZM24 18.5h4.8a1.3 1.3 0 0 1 0 2.6H24v-2.6Zm11.2 0H40v2.6h-4.8a1.3 1.3 0 0 1 0-2.6Z"
    />
    <path d="M20.5 18.5a2.2 2.2 0 0 1 2.2 2.2c0 5.1 4.2 9.3 9.3 9.3s9.3-4.2 9.3-9.3a2.2 2.2 0 1 1 4.4 0c0 7.6-6.1 13.7-13.7 13.7s-13.7-6.1-13.7-13.7a2.2 2.2 0 0 1 2.2-2.2Z" />
    <rect x="25.2" y="37" width="13.6" height="22" rx="6.8" />
  </svg>
);

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'sm',
  variant = 'wordmark',
  tone = 'auto',
  decorative = false,
  className = '',
}) => {
  const theme = useThemeStore((s) => s.theme);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const isDark = tone === 'dark' || (tone === 'auto' && theme === 'obsidian');
  const src =
    variant === 'wordmark'
      ? isDark
        ? '/brand/logo-wordmark-dark.png'
        : '/brand/logo-wordmark-light.png'
      : variant === 'mark'
        ? '/brand/logo-mark-clean.png'
        : isDark
          ? '/brand/logo-badge-obsidian.png'
          : '/brand/logo-badge-frost.png';

  const failed = failedSrc === src;
  const radius = size === 'lg' ? 'rounded-[14px]' : 'rounded-[10px]';

  if (failed) {
    if (variant === 'wordmark') {
      return (
        <span
          aria-label={decorative ? undefined : 'Voicey'}
          aria-hidden={decorative || undefined}
          className={[
            'inline-flex items-baseline font-bold tracking-[-0.04em] lowercase leading-none select-none shrink-0',
            WORDMARK_TEXT_CLASSES[size],
            isDark ? 'text-[#F5F7FA]' : 'text-[#0B0D13]',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <span>vo</span>
          <MicIGlyph className="inline-block w-[0.55em] h-[0.95em] mx-[0.02em] self-center" />
          <span>cey</span>
        </span>
      );
    }

    if (variant === 'mark') {
      return (
        <span
          aria-hidden={decorative || undefined}
          className={`${SQUARE_SIZE_CLASSES[size]} inline-flex items-center justify-center shrink-0 ${className}`}
        >
          <MicIGlyph className="w-full h-full" />
        </span>
      );
    }

    return (
      <div
        aria-hidden={decorative || undefined}
        className={`${SQUARE_SIZE_CLASSES[size]} ${radius} ${
          isDark
            ? 'bg-[#0B0F1A] border border-white/15'
            : 'bg-white border border-slate-900/10'
        } flex items-center justify-center shrink-0 ${className}`}
      >
        <MicIGlyph className={size === 'lg' ? 'w-7 h-7' : 'w-4 h-4'} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={decorative ? '' : variant === 'wordmark' ? 'Voicey' : 'Voicey emblem'}
      aria-hidden={decorative || undefined}
      draggable={false}
      onError={() => setFailedSrc(src)}
      className={[
        variant === 'wordmark'
          ? `${WORDMARK_SIZE_CLASSES[size]} object-contain`
          : variant === 'badge'
            ? `${SQUARE_SIZE_CLASSES[size]} ${radius} shadow-xs object-cover`
            : `${SQUARE_SIZE_CLASSES[size]} object-contain`,
        'shrink-0 select-none',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    />
  );
};
