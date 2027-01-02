import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Flag, Pause, Play, RotateCcw } from 'lucide-react';
import type { StitchedSegmentOffset } from '../../utils/audioUtils';
import { DEFAULT_WAVEFORM_BARS, extractWaveformPeaks } from '../../utils/waveformPeaks';
import { FloatingMenuPortal } from '../common/FloatingMenuPortal';
import { AudioExportMenu } from './AudioExportMenu';

const SPEED_OPTIONS = [0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.2, 1.5] as const;

function fmtTime(sec: number): string {
  const safe = Number.isFinite(sec) && sec > 0 ? Math.floor(sec) : 0;
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface TransportPlayerDockProps {
  audioUrl: string;
  genId: string;
  durationHint?: number;
  voiceName: string;
  isOutdatedTake?: boolean;
  segments?: StitchedSegmentOffset[];
  stitchedBlob?: Blob | null;
  onReroll?: () => void;
  onReport?: () => void;
  disabled?: boolean;
}

export const TransportPlayerDock: React.FC<TransportPlayerDockProps> = (props) => {
  const [speed, setSpeed] = useState<number>(1.0);

  return (
    <TransportPlayerDockInner
      key={`${props.genId}:${props.audioUrl}`}
      {...props}
      speed={speed}
      onSelectSpeed={setSpeed}
    />
  );
};

interface TransportPlayerDockInnerProps extends TransportPlayerDockProps {
  speed: number;
  onSelectSpeed: (nextSpeed: number) => void;
}

const TransportPlayerDockInner: React.FC<TransportPlayerDockInnerProps> = ({
  audioUrl,
  genId,
  durationHint = 0,
  voiceName,
  isOutdatedTake = false,
  segments,
  stitchedBlob = null,
  onReroll,
  onReport,
  disabled = false,
  speed,
  onSelectSpeed,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const speedTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(durationHint);
  const [waveformBars, setWaveformBars] = useState<number[]>(() => [...DEFAULT_WAVEFORM_BARS]);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubRatio, setScrubRatio] = useState(0);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void extractWaveformPeaks(audioUrl, DEFAULT_WAVEFORM_BARS.length, controller.signal).then(
      (bars) => {
        if (!controller.signal.aborted) {
          setWaveformBars(bars);
        }
      }
    );
    return () => controller.abort();
  }, [audioUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio.playbackRate = speed;
      void audio
        .play()
        .then(() => {
          setPlaybackError(null);
          setPlaying(true);
        })
        .catch((err: unknown) => {
          setPlaying(false);
          if (!(err instanceof DOMException && err.name === 'AbortError')) {
            setPlaybackError("Clip expired or couldn't load — click Generate to refresh.");
          }
        });
    }
  };

  const selectSpeed = (nextSpeed: number) => {
    onSelectSpeed(nextSpeed);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextSpeed;
    }
    setSpeedMenuOpen(false);
  };

  const commitScrubFromClientX = (el: HTMLDivElement, clientX: number) => {
    const audio = audioRef.current;
    const total = audio?.duration && Number.isFinite(audio.duration) ? audio.duration : duration;
    const rect = el.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    setScrubRatio(ratio);
    if (audio && total && Number.isFinite(total)) {
      const nextTime = ratio * total;
      audio.currentTime = nextTime;
      setCurrentTime(nextTime);
    }
  };

  const handleScrubPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsScrubbing(true);
    commitScrubFromClientX(e.currentTarget, e.clientX);
  };

  const handleScrubPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId || !isScrubbing) return;
    commitScrubFromClientX(e.currentTarget, e.clientX);
  };

  const handleScrubPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    pointerIdRef.current = null;
    setIsScrubbing(false);
  };

  const effectiveDuration = duration > 0 ? duration : durationHint;
  const progressRatio = isScrubbing
    ? scrubRatio
    : effectiveDuration > 0
      ? Math.max(0, Math.min(1, currentTime / effectiveDuration))
      : 0;
  const previewScrubTime = scrubRatio * (effectiveDuration || 0);
  const displayTime = isScrubbing ? previewScrubTime : currentTime;
  const activeSegment =
    segments && segments.length > 0
      ? segments.find((s) => displayTime >= s.startSec && displayTime < s.endSec) ??
        segments[segments.length - 1]
      : undefined;
  const displayVoiceName = activeSegment ? activeSegment.speakerName : voiceName;

  return (
    <footer
      aria-label="Audio Playback Transport"
      className="voicey-glass-card rounded-[22px] px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-5"
    >
      <audio
        ref={audioRef}
        src={audioUrl}
        onLoadedMetadata={() => {
          setPlaybackError(null);
          if (audioRef.current && Number.isFinite(audioRef.current.duration)) {
            setDuration(audioRef.current.duration);
          }
        }}
        onError={() => {
          setPlaying(false);
          setPlaybackError("Clip expired or couldn't load — click Generate to refresh.");
        }}
        onTimeUpdate={() => {
          if (audioRef.current) setCurrentTime(audioRef.current.currentTime);
        }}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
        preload="metadata"
      />

      {/* Play + Meta */}
      <div className="flex items-center gap-3.5 shrink-0">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'Pause generated audio' : 'Play generated audio'}
          className="w-10 h-10 rounded-full bg-(--color-system-blue) text-white flex items-center justify-center hover:brightness-110 active:scale-95 transition-all shadow-sm shrink-0 cursor-pointer"
        >
          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5 fill-current" />}
        </button>

        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[13px] font-medium text-(--color-text) truncate max-w-45">
              {displayVoiceName}
            </span>
            {isOutdatedTake && (
              <span className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium bg-(--color-surface-muted)/80 text-(--color-text-secondary) border border-(--color-border)/60">
                Previous take
              </span>
            )}
          </div>
          <span className="font-mono-tabular text-xs text-(--color-text-secondary)">
            {fmtTime(currentTime)} / {fmtTime(effectiveDuration)}
          </span>
          {playbackError && (
            <span className="text-[11px] text-(--color-danger) leading-snug max-w-56">
              {playbackError}
            </span>
          )}
        </div>
      </div>

      {/* Scrubbable Pro-Audio Waveform */}
      <div
        role="slider"
        tabIndex={0}
        aria-label="Audio playback position"
        aria-valuemin={0}
        aria-valuemax={Math.round(effectiveDuration)}
        aria-valuenow={Math.round(currentTime)}
        style={{ touchAction: 'none' }}
        onPointerDown={handleScrubPointerDown}
        onPointerMove={handleScrubPointerMove}
        onPointerUp={handleScrubPointerEnd}
        onPointerCancel={handleScrubPointerEnd}
        onKeyDown={(e) => {
          const audio = audioRef.current;
          if (!audio || !effectiveDuration) return;
          if (e.key === 'ArrowRight') {
            audio.currentTime = Math.min(effectiveDuration, audio.currentTime + 2);
            setCurrentTime(audio.currentTime);
          } else if (e.key === 'ArrowLeft') {
            audio.currentTime = Math.max(0, audio.currentTime - 2);
            setCurrentTime(audio.currentTime);
          }
        }}
        className="relative flex-1 flex items-center justify-between gap-0.5 sm:gap-1 h-9 px-1 cursor-pointer select-none"
      >
        {isScrubbing && (
          <div
            aria-hidden="true"
            style={{ left: `${Math.max(8, Math.min(92, scrubRatio * 100))}%` }}
            className="pointer-events-none absolute -top-9 -translate-x-1/2 z-20 voicey-glass-popover rounded-full px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-(--color-text) shadow-md"
          >
            {fmtTime(previewScrubTime)}
          </div>
        )}

        {segments &&
          segments.length > 1 &&
          effectiveDuration > 0 &&
          segments.slice(1).map((seg) => (
            <span
              key={seg.blockId}
              aria-hidden="true"
              style={{
                left: `${Math.max(1, Math.min(99, (seg.startSec / effectiveDuration) * 100))}%`,
              }}
              className="pointer-events-none absolute inset-y-0.5 w-px bg-(--color-text-tertiary)/55 z-10"
            />
          ))}

        {waveformBars.map((heightPx, idx) => {
          const active = (idx + 0.5) / waveformBars.length <= progressRatio;
          return (
            <span
              key={idx}
              className={[
                'flex-1 max-w-1.5 min-w-0.5 rounded-full transition-colors duration-100',
                active ? 'bg-(--color-system-blue)' : 'bg-(--color-border)',
              ].join(' ')}
              style={{ height: `${heightPx}px` }}
            />
          );
        })}
      </div>

      {/* Speed, Re-roll & Export */}
      <div className="flex items-center justify-end gap-2 shrink-0">
        <div className="relative shrink-0">
          <button
            ref={speedTriggerRef}
            type="button"
            onClick={() => setSpeedMenuOpen((o) => !o)}
            disabled={disabled}
            aria-expanded={speedMenuOpen}
            aria-haspopup="menu"
            title="Playback and export speed"
            className="voicey-glass-pill rounded-full px-3 py-1.5 font-mono-tabular text-xs text-(--color-text) hover:opacity-90 disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
          >
            <span>{speed.toFixed(1)}×</span>
            <ChevronDown
              className={`w-3 h-3 text-(--color-text-secondary) transition-transform ${
                speedMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          <FloatingMenuPortal
            open={speedMenuOpen}
            anchorRef={speedTriggerRef}
            onClose={() => setSpeedMenuOpen(false)}
            align="right"
            minWidth={136}
            maxWidth={160}
          >
            <div role="menu" aria-label="Playback speed" className="space-y-0.5">
              {SPEED_OPTIONS.map((opt) => {
                const selected = Math.abs(speed - opt) < 0.001;
                return (
                  <button
                    key={opt}
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    onClick={() => selectSpeed(opt)}
                    className={[
                      'w-full rounded-xl px-3 py-1.5 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer',
                      selected
                        ? 'voicey-segment-active text-(--color-text) font-semibold'
                        : 'text-(--color-text-secondary) hover:bg-(--color-surface-muted)/50 hover:text-(--color-text)',
                    ].join(' ')}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <span className="font-mono-tabular">{opt.toFixed(1)}×</span>
                      {opt === 1.0 && (
                        <span className="text-[10px] text-(--color-text-tertiary) font-normal">
                          Normal
                        </span>
                      )}
                    </span>
                    {selected && <Check className="w-3.5 h-3.5 text-(--color-system-blue) shrink-0" />}
                  </button>
                );
              })}
            </div>
          </FloatingMenuPortal>
        </div>

        {onReroll && (
          <button
            type="button"
            onClick={onReroll}
            disabled={disabled}
            title="Regenerate with new seed"
            className="voicey-glass-pill rounded-full px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-(--color-text) hover:opacity-90 disabled:opacity-45 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-(--color-text-secondary)" />
            <span className="hidden sm:inline">Re-roll</span>
          </button>
        )}

        <AudioExportMenu
          genId={genId}
          audioUrl={audioUrl}
          stitchedBlob={stitchedBlob}
          label={voiceName}
          speed={speed}
          disabled={disabled}
        />

        {onReport && (
          <button
            type="button"
            onClick={onReport}
            disabled={disabled}
            aria-label="Report audio issue"
            title="Report audio or safety issue"
            className="voicey-glass-pill w-8 h-8 rounded-full flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-warning) transition-colors disabled:opacity-45 cursor-pointer"
          >
            <Flag className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </footer>
  );
};
