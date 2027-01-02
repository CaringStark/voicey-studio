import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Pause, Play, Sparkles } from 'lucide-react';
import { animate, useMotionValue, useTransform, type PanInfo } from 'motion/react';
import * as m from 'motion/react-m';
import { getPublicVoiceTier, type PresetSpeakerOption } from '../../../../shared';

interface PresetSwipeDeckProps {
  presets: readonly PresetSpeakerOption[];
  selectedPresetId: string;
  playingPresetId?: string | null;
  onTogglePreview?: (preset: PresetSpeakerOption) => void;
  onUsePreset: (preset: PresetSpeakerOption) => void;
}

function getInitials(name: string): string {
  return (
    name
      .split(/[\s_]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'VP'
  );
}

export const PresetSwipeDeck: React.FC<PresetSwipeDeckProps> = ({
  presets,
  selectedPresetId,
  playingPresetId,
  onTogglePreview,
  onUsePreset,
}) => {
  const count = presets.length;
  const [frontIdx, setFrontIdx] = useState(() => {
    const found = presets.findIndex((p) => p.id === selectedPresetId);
    return found >= 0 ? found : 0;
  });
  const [swiping, setSwiping] = useState<{
    outgoingIdx: number;
    direction: -1 | 1;
  } | null>(null);

  // 1:1 live drag tracking without per-frame React re-renders
  const dragX = useMotionValue(0);
  const frontRotate = useTransform(dragX, [-180, 0, 180], [-8, 0, 8]);
  const frontScale = useTransform(dragX, [-180, 0, 180], [0.97, 1, 0.97]);
  const dragProgress = useTransform(dragX, (val) => Math.min(1, Math.abs(val) / 130));
  const secondY = useTransform(dragProgress, [0, 1], [14, 0]);
  const secondScale = useTransform(dragProgress, [0, 1], [0.94, 1]);
  const secondOpacity = useTransform(dragProgress, [0, 1], [0.78, 1]);
  const thirdY = useTransform(dragProgress, [0, 1], [26, 14]);
  const thirdScale = useTransform(dragProgress, [0, 1], [0.88, 0.94]);
  const thirdOpacity = useTransform(dragProgress, [0, 1], [0.48, 0.78]);

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (count === 0) return null;

  const safeFrontIdx = frontIdx % count;
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const commitCycle = (direction: -1 | 1, step: 1 | -1 = 1, velocityX = 0) => {
    if (count <= 1 || swiping) return;

    if (reducedMotion) {
      dragX.set(0);
      setFrontIdx((idx) => (idx + step + count) % count);
      return;
    }

    const outgoingIdx = safeFrontIdx;
    setSwiping({ outgoingIdx, direction });

    void animate(dragX, direction * 170, {
      type: 'spring',
      duration: 0.24,
      bounce: 0.14,
      velocity: velocityX,
    });

    timerRef.current = window.setTimeout(() => {
      dragX.jump(0);
      setFrontIdx((idx) => (idx + step + count) % count);
      setSwiping(null);
      timerRef.current = null;
    }, 175);
  };

  const handleFrontDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (swiping) return;
    const passedDistance = Math.abs(info.offset.x) >= 54;
    const passedVelocity = Math.abs(info.velocity.x) >= 420;

    if (passedDistance || passedVelocity) {
      const dir: -1 | 1 =
        (Math.abs(info.velocity.x) >= 420 ? info.velocity.x : info.offset.x) < 0 ? -1 : 1;
      commitCycle(dir, 1, info.velocity.x);
      return;
    }

    void animate(dragX, 0, {
      type: 'spring',
      duration: 0.34,
      bounce: 0.2,
      velocity: info.velocity.x,
    });
  };

  return (
    <div className="md:hidden space-y-4">
      {/* Stacked Swipe Deck Container */}
      <div
        className="relative h-57 w-full select-none overflow-x-clip overflow-y-visible"
        style={{ touchAction: 'pan-y' }}
      >
        {presets.map((preset, idx) => {
          const relOffset = (idx - safeFrontIdx + count) % count;
          const isOutgoing = swiping?.outgoingIdx === idx;
          const isFront = relOffset === 0;
          const isActiveSelected = selectedPresetId === preset.id;

          let zIndex = 5;
          if (isOutgoing) zIndex = 35;
          else if (isFront) zIndex = 30;
          else if (relOffset === 1) zIndex = 20;
          else if (relOffset === 2) zIndex = 10;

          const cardMotionStyle = isOutgoing || isFront
            ? {
                zIndex,
                x: dragX,
                rotate: frontRotate,
                scale: frontScale,
                opacity: isOutgoing ? 0.88 : 1,
                y: isOutgoing ? -6 : 0,
                touchAction: 'pan-y' as const,
              }
            : relOffset === 1
              ? { zIndex, y: secondY, scale: secondScale, opacity: secondOpacity }
              : relOffset === 2
                ? { zIndex, y: thirdY, scale: thirdScale, opacity: thirdOpacity }
                : { zIndex, y: 28, scale: 0.85, opacity: 0 };

          return (
            <m.article
              key={preset.id}
              aria-hidden={!isFront}
              drag={isFront && !swiping && count > 1 ? 'x' : false}
              dragConstraints={{ left: -170, right: 170 }}
              dragElastic={0.22}
              dragMomentum={false}
              onDragEnd={isFront ? handleFrontDragEnd : undefined}
              style={{
                ...cardMotionStyle,
                pointerEvents: isFront ? 'auto' : 'none',
              }}
              className={[
                'absolute inset-x-0 top-0 h-49 rounded-[22px] p-5 flex flex-col justify-between voicey-glass-popover',
                isFront ? 'cursor-grab active:cursor-grabbing' : '',
                isActiveSelected ? 'ring-1 ring-(--color-system-blue)/45' : '',
              ].join(' ')}
            >
              {/* Top: Speaker Identity & Language Pill */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={[
                      'w-11 h-11 rounded-full flex items-center justify-center text-xs font-semibold shrink-0',
                      isActiveSelected
                        ? 'bg-(--color-system-blue) text-white'
                        : 'bg-(--color-primary-soft) border border-(--color-system-blue)/35 text-(--color-system-blue)',
                    ].join(' ')}
                  >
                    {getInitials(preset.name)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h5 className="text-[15px] font-semibold text-(--color-text) truncate">
                        {preset.name}
                      </h5>
                      {isActiveSelected && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-(--color-system-blue)/20 border border-(--color-system-blue)/35 text-(--color-system-blue)">
                          <Check className="w-2.5 h-2.5" />
                          Selected
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-(--color-text-secondary) line-clamp-2 mt-0.5">
                      {preset.description}
                    </p>
                  </div>
                </div>

                <span className="voicey-glass-pill shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-mono-tabular text-(--color-text-secondary)">
                  {preset.defaultLanguage}
                </span>
              </div>

              {/* Bottom Action Bar */}
              <div className="pt-3 border-t border-(--color-border)/50 flex items-center justify-between gap-2.5">
                <span className="text-[11px] text-(--color-text-tertiary) inline-flex items-center gap-1 min-w-0 truncate">
                  <Sparkles className="w-3 h-3 text-(--color-system-blue) shrink-0" />
                  <span className="truncate">
                    {getPublicVoiceTier(preset.engine)}
                  </span>
                </span>

                <div className="flex items-center gap-2 shrink-0" onPointerDownCapture={(e) => e.stopPropagation()}>
                  {preset.previewUrl && onTogglePreview && (
                    <button
                      type="button"
                      onClick={() => onTogglePreview(preset)}
                      aria-label={
                        playingPresetId === preset.id
                          ? `Pause ${preset.name} preview`
                          : `Preview ${preset.name} voice`
                      }
                      className={[
                        'w-8 h-8 rounded-full flex items-center justify-center transition-all active:scale-95 cursor-pointer',
                        playingPresetId === preset.id
                          ? 'bg-(--color-system-blue) text-white'
                          : 'voicey-glass-pill text-(--color-text-secondary) hover:text-(--color-text)',
                      ].join(' ')}
                    >
                      {playingPresetId === preset.id ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5 ml-0.5 fill-current" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onUsePreset(preset)}
                    className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>{isActiveSelected ? 'Open in Studio' : 'Use Preset'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </m.article>
          );
        })}
      </div>

      {/* Tactile Stack Controls & Position Counter */}
      <div className="flex items-center justify-between gap-3 px-1">
        <button
          type="button"
          onClick={() => commitCycle(1, -1)}
          aria-label="Previous preset voice"
          className="voicey-glass-pill w-9 h-9 rounded-full flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-text) active:scale-95 transition-transform cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {presets.map((p, idx) => (
              <span
                key={p.id}
                className={[
                  'h-1.5 rounded-full transition-all duration-200',
                  idx === safeFrontIdx
                    ? 'w-4 bg-(--color-system-blue)'
                    : 'w-1.5 bg-(--color-border-strong)',
                ].join(' ')}
              />
            ))}
          </div>
          <span className="font-mono-tabular text-[11px] text-(--color-text-secondary) ml-1">
            {safeFrontIdx + 1} / {count}
          </span>
        </div>

        <button
          type="button"
          onClick={() => commitCycle(-1, 1)}
          aria-label="Next preset voice"
          className="voicey-glass-pill w-9 h-9 rounded-full flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-text) active:scale-95 transition-transform cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
