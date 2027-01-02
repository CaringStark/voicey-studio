import React, { useEffect, useRef, useState } from 'react';
import type { AudioFrequencyBands } from '../../hooks/useSingleAudioPreview';

const DEFAULT_WAVE_HEIGHTS = [12, 20, 28, 16, 24, 14, 28, 20, 16, 24, 12, 20, 26, 16, 22, 12, 20, 16, 17, 15] as const;

interface LiveWaveformProps {
  playing: boolean;
  elapsed: number;
  duration: number;
  sampleBands: () => AudioFrequencyBands;
}

/**
 * Audio-reactive showcase waveform. Idle bars are quiet; while a sample plays,
 * the bars follow the shared analyser and progress only advances with real playback.
 */
export const LiveWaveform: React.FC<LiveWaveformProps> = ({
  playing,
  elapsed,
  duration,
  sampleBands,
}) => {
  const barRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const bars = barRefs.current;
    if (!playing || reducedMotion) {
      bars.forEach((bar) => {
        if (bar) bar.style.transform = '';
      });
      return undefined;
    }

    let raf = 0;
    let energy = 0.16;
    let bass = 0.16;
    let treble = 0.16;
    const paint = (now: number) => {
      const bands = sampleBands();
      energy += (bands.energy - energy) * 0.22;
      bass += (bands.bass - bass) * 0.22;
      treble += (bands.treble - treble) * 0.22;
      const t = now / 1000;
      bars.forEach((bar, idx) => {
        if (!bar) return;
        const band = idx < 7 ? bass : idx > 13 ? treble : energy;
        const shape = 0.62 + 0.38 * Math.sin(idx * 1.31 + t * 5.4);
        const base = 0.26 + 0.14 * Math.abs(Math.sin(idx * 0.73 + t * 3.1));
        const level = Math.max(0.24, Math.min(1.28, base + band * 1.55 * shape));
        bar.style.transform = `scaleY(${level.toFixed(3)})`;
      });
      raf = window.requestAnimationFrame(paint);
    };
    raf = window.requestAnimationFrame(paint);
    return () => window.cancelAnimationFrame(raf);
  }, [playing, reducedMotion, sampleBands]);

  const progress = playing && duration > 0 ? Math.min(1, Math.max(0, elapsed / duration)) : 0;
  const count = DEFAULT_WAVE_HEIGHTS.length;

  return (
    <div className="flex-1 flex items-center justify-between gap-1 h-8 px-1 min-w-0" aria-hidden="true">
      {DEFAULT_WAVE_HEIGHTS.map((heightPx, idx) => {
        const played = progress > 0 && idx / count <= progress;
        return (
          <span
            key={idx}
            ref={(node) => {
              barRefs.current[idx] = node;
            }}
            style={{ height: `${heightPx}px`, transformOrigin: 'center' }}
            className={`w-1 rounded-full transition-colors duration-150 ${
              played ? 'bg-[#4FA3FF]' : 'bg-(--color-border)'
            }`}
          />
        );
      })}
    </div>
  );
};
