import React, { useMemo } from 'react';
import { Clock, Smile } from 'lucide-react';
import {
  getSupportedTagsForEngine,
  type InlineTagOption,
  type TtsEngineId,
} from '../../../../shared';
import { FloatingMenuPortal } from '../common/FloatingMenuPortal';

interface EmotionTagPopoverProps {
  open: boolean;
  anchorRef: React.RefObject<HTMLElement | null>;
  engine: TtsEngineId;
  filterQuery?: string;
  activeIndex?: number;
  onSelectTag: (tag: InlineTagOption) => void;
  onClose: () => void;
}

export const EmotionTagPopover: React.FC<EmotionTagPopoverProps> = ({
  open,
  anchorRef,
  engine,
  filterQuery = '',
  activeIndex = 0,
  onSelectTag,
  onClose,
}) => {
  const allSupported = useMemo(() => getSupportedTagsForEngine(engine), [engine]);

  const filtered = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return allSupported;
    return allSupported.filter(
      (tag) =>
        tag.label.toLowerCase().includes(q) ||
        tag.syntax.toLowerCase().includes(q)
    );
  }, [allSupported, filterQuery]);

  const vocalTags = filtered.filter((t) => t.category === 'vocal');
  const pauseTags = filtered.filter((t) => t.category === 'pause');
  const hasAnyVocal = allSupported.some((t) => t.category === 'vocal');

  return (
    <FloatingMenuPortal
      open={open}
      anchorRef={anchorRef}
      onClose={onClose}
      minWidth={240}
      maxWidth={300}
      className="p-2"
    >
      <div className="space-y-2">
        <div className="px-2 flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-(--color-text)">
            Emotions &amp; Pauses
          </span>
          {filterQuery && (
            <span className="font-mono-tabular text-[10px] text-(--color-system-blue)">
              [{filterQuery}
            </span>
          )}
        </div>

        {!hasAnyVocal && (
          <p className="mx-1 rounded-xl bg-(--color-surface-muted)/60 px-2.5 py-2 text-[11px] text-(--color-text-secondary) leading-snug">
            Vocal sounds like [laugh] and [sigh] unlock on Expressive and Pro voices.
          </p>
        )}

        {vocalTags.length > 0 && (
          <div className="space-y-0.5">
            <div className="px-2 text-[10px] font-medium text-(--color-text-tertiary) inline-flex items-center gap-1">
              <Smile className="w-3 h-3" />
              <span>Vocal sounds</span>
            </div>
            {vocalTags.map((tag, idx) => {
              const isHighlighted = idx === activeIndex;
              return (
                <button
                  key={tag.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelectTag(tag);
                  }}
                  className={[
                    'w-full rounded-xl px-2.5 py-1.5 flex items-center justify-between text-left transition-colors cursor-pointer',
                    isHighlighted
                      ? 'bg-(--color-primary-soft) text-(--color-system-blue)'
                      : 'hover:bg-(--color-surface-muted)/60 text-(--color-text)',
                  ].join(' ')}
                >
                  <span className="text-xs font-medium">{tag.label}</span>
                  <span className="font-mono-tabular text-[10px] text-(--color-system-blue)">
                    {tag.syntax}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {pauseTags.length > 0 && (
          <div className="space-y-0.5">
            <div className="px-2 text-[10px] font-medium text-(--color-text-tertiary) inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>Pauses</span>
            </div>
            {pauseTags.map((tag, idx) => {
              const isHighlighted = vocalTags.length + idx === activeIndex;
              return (
                <button
                  key={tag.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelectTag(tag);
                  }}
                  className={[
                    'w-full rounded-xl px-2.5 py-1.5 flex items-center justify-between text-left transition-colors cursor-pointer',
                    isHighlighted
                      ? 'bg-(--color-primary-soft) text-(--color-system-blue)'
                      : 'hover:bg-(--color-surface-muted)/60 text-(--color-text)',
                  ].join(' ')}
                >
                  <span className="text-xs font-medium">{tag.label}</span>
                  <span className="font-mono-tabular text-[10px] text-(--color-text-secondary)">
                    {tag.syntax}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {filtered.length === 0 && (
          <div className="px-2 py-3 text-center text-xs text-(--color-text-tertiary)">
            No supported tags match “{filterQuery}”.
          </div>
        )}
      </div>
    </FloatingMenuPortal>
  );
};
