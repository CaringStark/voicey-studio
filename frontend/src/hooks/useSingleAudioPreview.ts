import { useCallback, useEffect, useRef, useState } from 'react';

export interface AudioFrequencyBands {
  energy: number;
  bass: number;
  treble: number;
}

export interface UseSingleAudioPreviewOptions {
  enableAnalyser?: boolean;
}

export interface SingleAudioPreviewState {
  playingId: string | null;
  currentTime: number;
  duration: number;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  sampleBands: () => AudioFrequencyBands;
  toggle: (id: string, src: string, onUnavailable?: () => void) => void;
  stop: () => void;
}

const ZERO_BANDS: AudioFrequencyBands = { energy: 0, bass: 0, treble: 0 };

/**
 * Shared single-channel HTMLAudio controller so auditioning any preset or showcase sample
 * stops any previous sample cleanly instead of overlapping clips. Optionally attaches a
 * Web Audio AnalyserNode for zero-rerender 60fps shader / visualizer telemetry.
 */
export function useSingleAudioPreview(
  options: UseSingleAudioPreviewOptions = {}
): SingleAudioPreviewState {
  const { enableAnalyser = false } = options;

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const unavailableCallbackRef = useRef<(() => void) | undefined>(undefined);
  const activeIdRef = useRef<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  const [playingId, setPlayingId] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const ensureAnalyserConnected = useCallback(
    (audio: HTMLAudioElement) => {
      if (!enableAnalyser || typeof window === 'undefined' || analyserRef.current) return;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      try {
        const ctx = new AudioCtx();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.8;

        const source = ctx.createMediaElementSource(audio);
        source.connect(analyser);
        analyser.connect(ctx.destination);

        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
        freqDataRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      } catch {
        // Fallback gracefully if MediaElementAudioSource is unsupported
      }
    },
    [enableAnalyser]
  );

  const sampleBands = useCallback((): AudioFrequencyBands => {
    const analyser = analyserRef.current;
    const bins = freqDataRef.current;
    const audio = audioRef.current;
    if (!analyser || !bins || !audio || audio.paused) {
      return ZERO_BANDS;
    }

    analyser.getByteFrequencyData(bins);
    const len = bins.length;
    if (len === 0) return ZERO_BANDS;

    let total = 0;
    let bassSum = 0;
    let trebleSum = 0;
    const bassEnd = Math.max(1, Math.floor(len * 0.28));
    const trebleStart = Math.max(bassEnd, Math.floor(len * 0.55));

    for (let i = 0; i < len; i++) {
      const v = (bins[i] ?? 0) / 255;
      total += v;
      if (i < bassEnd) bassSum += v;
      if (i >= trebleStart) trebleSum += v;
    }

    return {
      energy: total / len,
      bass: bassSum / bassEnd,
      treble: trebleSum / Math.max(1, len - trebleStart),
    };
  }, []);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    activeIdRef.current = null;
    setPlayingId(null);
    setCurrentTime(0);
  }, []);

  const toggle = useCallback(
    (id: string, src: string, onUnavailable?: () => void) => {
      if (typeof Audio === 'undefined') return;
      unavailableCallbackRef.current = onUnavailable;

      let audio = audioRef.current;
      if (!audio) {
        audio = new Audio();
        audio.preload = 'none';
        audio.crossOrigin = 'anonymous';
        audioRef.current = audio;

        audio.onloadedmetadata = () => {
          if (audio && Number.isFinite(audio.duration)) {
            setDuration(audio.duration);
          }
        };
        audio.ontimeupdate = () => {
          if (audio) setCurrentTime(audio.currentTime);
        };
        audio.onended = () => {
          activeIdRef.current = null;
          setPlayingId(null);
          setCurrentTime(0);
        };
        audio.onerror = () => {
          activeIdRef.current = null;
          setPlayingId(null);
          setCurrentTime(0);
          unavailableCallbackRef.current?.();
        };
      }

      if (activeIdRef.current === id && !audio.paused) {
        audio.pause();
        setPlayingId(null);
        return;
      }

      ensureAnalyserConnected(audio);
      if (audioCtxRef.current?.state === 'suspended') {
        void audioCtxRef.current.resume().catch(() => {});
      }

      const resolvedTarget = new URL(src, window.location.origin).href;
      if (audio.src !== resolvedTarget) {
        audio.src = src;
        setCurrentTime(0);
        setDuration(0);
      }

      activeIdRef.current = id;
      setPlayingId(id);

      void audio.play().catch(() => {
        activeIdRef.current = null;
        setPlayingId(null);
        unavailableCallbackRef.current?.();
      });
    },
    [ensureAnalyserConnected]
  );

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
        audioRef.current = null;
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      analyserRef.current = null;
      freqDataRef.current = null;
    };
  }, []);

  return {
    playingId,
    currentTime,
    duration,
    audioRef,
    sampleBands,
    toggle,
    stop,
  };
}
