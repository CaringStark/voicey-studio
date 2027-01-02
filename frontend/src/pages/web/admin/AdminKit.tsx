import React from 'react';
import type { LucideIcon } from 'lucide-react';

export const adminCard = 'voicey-glass-card rounded-[18px]';

export const adminFocus =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--color-system-blue)/50';

export const adminPrimaryBtn =
  'voicey-btn-accent voicey-pressable voicey-focus-ring h-9 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold inline-flex disabled:cursor-not-allowed disabled:opacity-50';

export const adminGhostBtn =
  'voicey-glass-pill voicey-pressable voicey-focus-ring h-9 cursor-pointer items-center justify-center gap-2 rounded-full px-3.5 text-xs font-semibold text-(--color-text) inline-flex transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50';

export const adminDangerBtn =
  'h-9 cursor-pointer items-center justify-center gap-2 rounded-full border border-(--color-danger)/30 bg-(--color-danger-soft) px-3.5 text-xs font-semibold text-(--color-danger) inline-flex transition-colors hover:bg-(--color-danger) hover:text-white disabled:cursor-not-allowed disabled:opacity-50';

export const adminField =
  'h-10 w-full rounded-xl border border-(--color-border) bg-(--color-surface-muted)/50 px-3.5 text-xs text-(--color-text) placeholder:text-(--color-text-tertiary) transition-colors focus:border-(--color-system-blue) focus:outline-none focus:ring-2 focus:ring-(--color-system-blue)/20';

export const adminLabel =
  'mb-1.5 block font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.14em] text-(--color-text-tertiary)';

export const adminTh =
  'px-3 py-2.5 text-left font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.08em] text-(--color-text-tertiary)';

export const adminTd = 'px-3 py-3 align-middle';

export const adminInner = 'rounded-xl border border-(--color-border)/70 bg-(--color-card-2)/60';

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.16em] text-(--color-system-blue)">
            {eyebrow}
          </p>
        )}
        <h2 className="text-[22px] font-bold tracking-[-0.025em] text-(--color-text) sm:text-[26px]">
          {title}
        </h2>
        {description && (
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-(--color-text-2) sm:text-[13px]">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function AdminTabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: Array<{ id: T; label: string; icon?: LucideIcon; count?: number }>;
  value: T;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="voicey-glass-pill inline-flex w-full gap-1 overflow-x-auto rounded-full p-1 sm:w-fit"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const selected = value === tab.id;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={selected}
            onClick={() => onChange(tab.id)}
            className={[
              'h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors inline-flex',
              adminFocus,
              selected
                ? 'voicey-segment-active text-(--color-text)'
                : 'text-(--color-text-secondary) hover:text-(--color-text)',
            ].join(' ')}
          >
            {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span
                className={[
                  'rounded-full px-1.5 py-0.5 font-mono-tabular text-[10px]',
                  selected
                    ? 'bg-(--color-primary-soft) text-(--color-system-blue)'
                    : 'bg-(--seg-track-bg) text-(--color-text-secondary)',
                ].join(' ')}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

type StatTone = 'neutral' | 'blue' | 'mint' | 'amber' | 'violet' | 'danger';

const STAT_TONE: Record<StatTone, { tile: string; value: string }> = {
  neutral: {
    tile: 'bg-(--seg-track-bg) text-(--color-text-secondary)',
    value: 'text-(--color-text)',
  },
  blue: {
    tile: 'bg-(--color-primary-soft) text-(--color-system-blue)',
    value: 'text-(--color-text)',
  },
  mint: {
    tile: 'bg-(--color-success-soft) text-(--color-success)',
    value: 'text-(--color-success)',
  },
  amber: {
    tile: 'bg-(--color-warning-soft) text-(--color-warning)',
    value: 'text-(--color-warning)',
  },
  violet: {
    tile: 'bg-[rgba(124,77,255,0.12)] text-[#6B46C1] dark:text-[#B9A2FF]',
    value: 'text-(--color-text)',
  },
  danger: {
    tile: 'bg-(--color-danger-soft) text-(--color-danger)',
    value: 'text-(--color-danger)',
  },
};

export function AdminStatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'neutral',
  loading,
  delta,
  footer,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: LucideIcon;
  tone?: StatTone;
  loading?: boolean;
  delta?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const toneMap = STAT_TONE[tone];
  return (
    <div className={`${adminCard} p-4 sm:p-5`}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.14em] text-(--color-text-tertiary)">
          {label}
        </span>
        {Icon && (
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${toneMap.tile}`}>
            <Icon className="h-[15px] w-[15px]" strokeWidth={2} aria-hidden="true" />
          </span>
        )}
      </div>
      <div className={`text-xl font-bold tracking-[-0.02em] font-mono-tabular sm:text-2xl ${toneMap.value}`}>
        {loading ? (
          <span className="inline-block h-6 w-20 animate-pulse rounded-md bg-(--seg-track-bg) align-middle" />
        ) : (
          value
        )}
      </div>
      {(hint || delta) && (
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          {delta}
          {hint && <p className="text-[11px] text-(--color-text-secondary)">{hint}</p>}
        </div>
      )}
      {footer && <div className="mt-2.5">{footer}</div>}
    </div>
  );
}

export function AdminEmpty({
  icon: Icon,
  title,
  hint,
  action,
}: {
  icon: LucideIcon;
  title: string;
  hint?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-(--color-border-strong) px-6 py-12 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-(--seg-track-bg) text-(--color-text-secondary)">
        <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
      </span>
      <p className="text-sm font-semibold text-(--color-text)">{title}</p>
      {hint && <p className="max-w-xs text-xs leading-relaxed text-(--color-text-secondary)">{hint}</p>}
      {action}
    </div>
  );
}

export function AdminPanel({
  title,
  description,
  icon: Icon,
  actions,
  children,
  className = '',
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`${adminCard} p-4 sm:p-5 ${className}`.trim()}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          {Icon && (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-(--color-primary-soft) text-(--color-system-blue)">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-(--color-text)">{title}</h3>
            {description && (
              <p className="mt-0.5 text-xs leading-relaxed text-(--color-text-secondary)">{description}</p>
            )}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export function AdminPagination({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (next: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;
  return (
    <div className="flex items-center justify-between gap-3 pt-2 text-[11px] text-(--color-text-secondary)">
      <span className="font-mono-tabular">
        {page * pageSize + 1}–{Math.min(total, (page + 1) * pageSize)} of {total}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 0}
          onClick={() => onPage(page - 1)}
          className="voicey-glass-pill rounded-full px-3 py-1 font-medium text-(--color-text) cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
        >
          Previous
        </button>
        <span className="font-mono-tabular px-1">
          {page + 1}/{totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages - 1}
          onClick={() => onPage(page + 1)}
          className="voicey-glass-pill rounded-full px-3 py-1 font-medium text-(--color-text) cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}
