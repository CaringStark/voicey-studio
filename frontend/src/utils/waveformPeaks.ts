const MIN_BAR_PX = 5;
const MAX_BAR_PX = 30;
const MAX_CACHE_ENTRIES = 40;

export const DEFAULT_WAVEFORM_BARS: readonly number[] = [
  10, 16, 24, 14, 28, 20, 12, 24, 18, 28, 22, 12, 25, 18, 28, 20, 14, 26, 18, 10,
  22, 26, 16, 12, 22, 16, 10, 20, 26, 14, 24, 18, 12, 25, 19, 13, 21, 15, 11, 14,
];

const peaksCache = new Map<string, number[]>();

function rememberPeaks(cacheKey: string, bars: number[]): void {
  if (peaksCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = peaksCache.keys().next().value;
    if (oldest) peaksCache.delete(oldest);
  }
  peaksCache.set(cacheKey, bars);
}

function getCacheKey(audioUrl: string): string {
  return audioUrl.split('?token=')[0] || audioUrl;
}

/**
 * Decodes an audio file with Web Audio API and buckets its RMS/peak envelope into
 * normalized pixel heights for the waveform scrubber. Falls back gracefully if decoding fails.
 */
export async function extractWaveformPeaks(
  audioUrl: string,
  barCount = DEFAULT_WAVEFORM_BARS.length,
  signal?: AbortSignal
): Promise<number[]> {
  if (!audioUrl) return [...DEFAULT_WAVEFORM_BARS].slice(0, barCount);

  const cacheKey = `${getCacheKey(audioUrl)}:${barCount}`;
  const cached = peaksCache.get(cacheKey);
  if (cached) return cached;

  const AudioCtx =
    typeof window !== 'undefined'
      ? window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      : undefined;

  if (!AudioCtx) {
    return [...DEFAULT_WAVEFORM_BARS].slice(0, barCount);
  }

  let ctx: AudioContext | null = null;
  try {
    const res = await fetch(audioUrl, { signal });
    if (!res.ok) {
      throw new Error(`Waveform fetch HTTP ${res.status}`);
    }
    const rawBuffer = await res.arrayBuffer();
    if (signal?.aborted) {
      return [...DEFAULT_WAVEFORM_BARS].slice(0, barCount);
    }

    ctx = new AudioCtx();
    const audioBuffer = await ctx.decodeAudioData(rawBuffer);
    const channel = audioBuffer.getChannelData(0);
    if (!channel || channel.length === 0) {
      return [...DEFAULT_WAVEFORM_BARS].slice(0, barCount);
    }

    const totalSamples = channel.length;
    const blockSize = Math.max(1, Math.floor(totalSamples / barCount));
    const rawAmps = new Array<number>(barCount);
    let maxAmp = 0;

    for (let i = 0; i < barCount; i++) {
      const start = i * blockSize;
      const end = i === barCount - 1 ? totalSamples : Math.min(totalSamples, start + blockSize);
      const step = Math.max(1, Math.floor((end - start) / 48));
      let peak = 0;
      let sumSq = 0;
      let count = 0;

      for (let j = start; j < end; j += step) {
        const val = Math.abs(channel[j] ?? 0);
        if (val > peak) peak = val;
        sumSq += val * val;
        count += 1;
      }

      const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
      const blended = peak * 0.55 + rms * 0.45;
      rawAmps[i] = blended;
      if (blended > maxAmp) maxAmp = blended;
    }

    const safeMax = maxAmp > 0.001 ? maxAmp : 1;
    const bars = rawAmps.map((amp) => {
      const normalized = Math.pow(Math.min(1, amp / safeMax), 0.78);
      return Math.round(MIN_BAR_PX + normalized * (MAX_BAR_PX - MIN_BAR_PX));
    });

    rememberPeaks(cacheKey, bars);
    return bars;
  } catch {
    return [...DEFAULT_WAVEFORM_BARS].slice(0, barCount);
  } finally {
    if (ctx && ctx.state !== 'closed') {
      await ctx.close().catch(() => {});
    }
  }
}
