import { MAX_REFERENCE_AUDIO_BYTES, type ExportFormat } from '../../../shared';

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

/**
 * Encodes a Web Audio AudioBuffer into a clean 16-bit mono PCM WAV Blob.
 */
export function encodeAudioBufferToWav(audioBuffer: AudioBuffer): Blob {
  const sampleRate = audioBuffer.sampleRate;
  const length = audioBuffer.length;
  const numChannels = audioBuffer.numberOfChannels;
  const pcmData = new Float32Array(length);

  for (let ch = 0; ch < numChannels; ch++) {
    const channelData = audioBuffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      pcmData[i] = (pcmData[i] ?? 0) + channelData[i]! / numChannels;
    }
  }

  const dataByteLength = length * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    const clamped = Math.max(-1, Math.min(1, pcmData[i] ?? 0));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export async function normalizeRecordedBlobToWavFile(
  blob: Blob,
  filename = 'recorded_sample.wav'
): Promise<File> {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    const wavBlob = encodeAudioBufferToWav(decoded);
    return new File([wavBlob], filename, { type: 'audio/wav' });
  } finally {
    await ctx.close().catch(() => {});
  }
}

export async function inspectAudioFileInBrowser(file: File): Promise<{
  valid: boolean;
  duration?: number;
  sample_rate?: number;
  error?: string;
}> {
  if (file.size === 0 || file.size > MAX_REFERENCE_AUDIO_BYTES) {
    return {
      valid: false,
      error: `Audio clip must be under ${Math.round(MAX_REFERENCE_AUDIO_BYTES / (1024 * 1024))} MB.`,
    };
  }

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const buffer = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(buffer.slice(0));
    const duration = Number(decoded.duration.toFixed(2));
    const sampleRate = Math.round(decoded.sampleRate);

    if (duration < 3) {
      return {
        valid: false,
        duration,
        sample_rate: sampleRate,
        error: `Sample is ${duration}s — upload at least 3 seconds of clear speech.`,
      };
    }
    if (duration > 30) {
      return {
        valid: false,
        duration,
        sample_rate: sampleRate,
        error: `Sample is ${duration}s — keep reference clips between 3 and 30 seconds.`,
      };
    }

    return { valid: true, duration, sample_rate: sampleRate };
  } catch {
    return {
      valid: false,
      error: 'Could not decode this audio file. Please select a clean WAV, MP3, FLAC, or M4A recording.',
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}

/**
 * Slices `[startSec, endSec]` from an audio file in the browser and encodes a 16-bit mono
 * PCM WAV ready for voice-clone upload and Whisper transcription.
 */
export async function trimAudioFileToWav(
  file: File,
  startSec: number,
  endSec: number
): Promise<{ file: File; duration: number; sampleRate: number }> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const buffer = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(buffer.slice(0));
    const safeStart = Math.max(0, Math.min(decoded.duration - 0.1, startSec));
    const safeEnd = Math.max(safeStart + 0.1, Math.min(decoded.duration, endSec));
    const spanSec = safeEnd - safeStart;

    if (spanSec < 3) {
      throw new Error('Selected trim window must be at least 3 seconds long.');
    }

    const startFrame = Math.floor(safeStart * decoded.sampleRate);
    const endFrame = Math.min(decoded.length, Math.ceil(safeEnd * decoded.sampleRate));
    const frameCount = Math.max(1, endFrame - startFrame);
    const trimmedBuffer = ctx.createBuffer(
      decoded.numberOfChannels,
      frameCount,
      decoded.sampleRate
    );

    for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
      const slice = decoded.getChannelData(ch).subarray(startFrame, endFrame);
      trimmedBuffer.getChannelData(ch).set(slice);
    }

    const wavBlob = encodeAudioBufferToWav(trimmedBuffer);
    const baseName = file.name.replace(/\.[^/.]+$/, '') || 'voice_sample';
    const trimmedFile = new File([wavBlob], `${baseName}_trimmed.wav`, { type: 'audio/wav' });
    return {
      file: trimmedFile,
      duration: Number((frameCount / decoded.sampleRate).toFixed(2)),
      sampleRate: Math.round(decoded.sampleRate),
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}

export async function triggerBrowserAudioDownload(
  blob: Blob,
  filename: string,
  mimeType: string
): Promise<void> {
  const isTouchMobile =
    typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  if (isTouchMobile && typeof navigator.share === 'function' && typeof File !== 'undefined') {
    const file = new File([blob], filename, { type: mimeType });
    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: filename });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
}

let cachedFfmpeg: import('@ffmpeg/ffmpeg').FFmpeg | null = null;

async function getLoadedFfmpeg(): Promise<import('@ffmpeg/ffmpeg').FFmpeg> {
  if (cachedFfmpeg && cachedFfmpeg.loaded) {
    return cachedFfmpeg;
  }

  const { FFmpeg } = await import('@ffmpeg/ffmpeg');
  const { toBlobURL } = await import('@ffmpeg/util');
  const ffmpeg = new FFmpeg();
  const baseURL = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm';

  await ffmpeg.load({
    coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
  });

  cachedFfmpeg = ffmpeg;
  return ffmpeg;
}

function buildAtempoFilter(speed: number): string {
  const clamped = Math.max(0.5, Math.min(2.0, speed));
  return `atempo=${clamped.toFixed(2)}`;
}

/**
 * Converts a cloud WAV audio stream to WAV/MP3/FLAC with speed adjustment entirely in the browser.
 */
export async function exportCloudAudioInBrowser(
  audioUrl: string,
  format: ExportFormat,
  filenameBase: string,
  speed = 1.0
): Promise<void> {
  const res = await fetch(audioUrl, { credentials: 'include' });
  if (!res.ok) {
    throw new Error(`Could not fetch audio for export (${res.status}).`);
  }

  const inputBytes = new Uint8Array(await res.arrayBuffer());
  const needsSpeed = Math.abs(speed - 1.0) >= 0.02;
  const speedTag = needsSpeed ? `_${speed}x` : '';
  const safeBase = filenameBase.replace(/[^a-z0-9_-]/gi, '_') || 'voicey_audio';

  // Fast zero-WASM download when keeping lossless WAV at 1.0x
  if (format === 'wav' && !needsSpeed) {
    const wavBlob = new Blob([inputBytes], { type: 'audio/wav' });
    await triggerBrowserAudioDownload(wavBlob, `${safeBase}.wav`, 'audio/wav');
    return;
  }

  const ffmpeg = await getLoadedFfmpeg();
  const inputName = `in_${Date.now()}.wav`;
  const outName = `out_${Date.now()}.${format}`;

  await ffmpeg.writeFile(inputName, inputBytes);
  try {
    const args = ['-i', inputName];
    if (needsSpeed) {
      args.push('-filter:a', buildAtempoFilter(speed));
    }

    if (format === 'mp3') {
      args.push('-codec:a', 'libmp3lame', '-b:a', '192k');
    } else if (format === 'flac') {
      args.push('-codec:a', 'flac');
    } else {
      args.push('-codec:a', 'pcm_s16le');
    }
    args.push(outName);

    const exitCode = await ffmpeg.exec(args);
    if (exitCode !== 0) {
      throw new Error(`Browser audio encoder exited with code ${exitCode}.`);
    }

    const outData = await ffmpeg.readFile(outName);
    const outBytes =
      outData instanceof Uint8Array
        ? new Uint8Array(outData)
        : new TextEncoder().encode(String(outData));
    const mime =
      format === 'mp3' ? 'audio/mpeg' : format === 'flac' ? 'audio/flac' : 'audio/wav';
    await triggerBrowserAudioDownload(
      new Blob([outBytes], { type: mime }),
      `${safeBase}${speedTag}.${format}`,
      mime
    );
  } finally {
    await ffmpeg.deleteFile(inputName).catch(() => {});
    await ffmpeg.deleteFile(outName).catch(() => {});
  }
}

export interface StitchedSegmentOffset {
  blockId: string;
  speakerName: string;
  startSec: number;
  endSec: number;
}

export interface StitchSegmentInput {
  blockId: string;
  speakerName: string;
  audioUrl: string;
  pauseAfterSec?: number;
}

function resampleLinearMono(
  source: Float32Array,
  fromRate: number,
  toRate: number
): Float32Array {
  if (fromRate === toRate || source.length === 0) return source;
  const ratio = fromRate / toRate;
  const targetLength = Math.max(1, Math.round(source.length / ratio));
  const out = new Float32Array(targetLength);
  for (let i = 0; i < targetLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = source[idx] ?? 0;
    const s1 = source[Math.min(idx + 1, source.length - 1)] ?? s0;
    out[i] = s0 + (s1 - s0) * frac;
  }
  return out;
}

function downmixToMono(buffer: AudioBuffer): Float32Array {
  const length = buffer.length;
  const channels = buffer.numberOfChannels;
  const mono = new Float32Array(length);
  for (let ch = 0; ch < channels; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      mono[i] = (mono[i] ?? 0) + data[i]! / channels;
    }
  }
  return mono;
}

/**
 * Fetches, decodes, resamples, and concatenates block audio clips into one mono PCM WAV
 * master so multi-speaker scripts scrub and export seamlessly without gaps or drift.
 */
export async function stitchAudioUrlsToWav(
  segments: StitchSegmentInput[],
  targetSampleRate = 24000
): Promise<{
  blob: Blob;
  objectUrl: string;
  totalDurationSec: number;
  offsets: StitchedSegmentOffset[];
}> {
  if (segments.length === 0) {
    throw new Error('No completed audio segments to stitch.');
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded: {
      blockId: string;
      speakerName: string;
      samples: Float32Array;
      pauseSamples: number;
    }[] = [];

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i]!;
      const res = await fetch(seg.audioUrl, { credentials: 'include' });
      if (!res.ok) {
        throw new Error(`Could not fetch clip for ${seg.speakerName} (${res.status}).`);
      }
      const bytes = await res.arrayBuffer();
      const buffer = await ctx.decodeAudioData(bytes.slice(0));
      const mono = downmixToMono(buffer);
      const resampled = resampleLinearMono(mono, buffer.sampleRate, targetSampleRate);
      const isLast = i === segments.length - 1;
      const pauseSec = isLast ? 0 : (seg.pauseAfterSec ?? 0.25);
      decoded.push({
        blockId: seg.blockId,
        speakerName: seg.speakerName,
        samples: resampled,
        pauseSamples: Math.max(0, Math.round(pauseSec * targetSampleRate)),
      });
    }

    const totalSamples = decoded.reduce(
      (sum, item) => sum + item.samples.length + item.pauseSamples,
      0
    );
    const outBuffer = ctx.createBuffer(1, Math.max(1, totalSamples), targetSampleRate);
    const channel = outBuffer.getChannelData(0);
    const offsets: StitchedSegmentOffset[] = [];
    let cursor = 0;

    for (const item of decoded) {
      channel.set(item.samples, cursor);
      const startSec = cursor / targetSampleRate;
      const endSec = (cursor + item.samples.length) / targetSampleRate;
      offsets.push({
        blockId: item.blockId,
        speakerName: item.speakerName,
        startSec,
        endSec,
      });
      cursor += item.samples.length + item.pauseSamples;
    }

    const blob = encodeAudioBufferToWav(outBuffer);
    const objectUrl = URL.createObjectURL(blob);
    return {
      blob,
      objectUrl,
      totalDurationSec: totalSamples / targetSampleRate,
      offsets,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}

/**
 * Exports an already-loaded WAV Blob (such as a stitched multi-speaker master) to
 * WAV/MP3/FLAC with optional speed adjustment in the browser.
 */
export async function exportAudioBlobInBrowser(
  wavBlob: Blob,
  format: ExportFormat,
  filenameBase: string,
  speed = 1.0
): Promise<void> {
  const needsSpeed = Math.abs(speed - 1.0) >= 0.02;
  const speedTag = needsSpeed ? `_${speed}x` : '';
  const safeBase = filenameBase.replace(/[^a-z0-9_-]/gi, '_') || 'voicey_studio';

  if (format === 'wav' && !needsSpeed) {
    await triggerBrowserAudioDownload(wavBlob, `${safeBase}.wav`, 'audio/wav');
    return;
  }

  const inputBytes = new Uint8Array(await wavBlob.arrayBuffer());
  const ffmpeg = await getLoadedFfmpeg();
  const inputName = `in_${Date.now()}.wav`;
  const outName = `out_${Date.now()}.${format}`;

  await ffmpeg.writeFile(inputName, inputBytes);
  try {
    const args = ['-i', inputName];
    if (needsSpeed) {
      args.push('-filter:a', buildAtempoFilter(speed));
    }

    if (format === 'mp3') {
      args.push('-codec:a', 'libmp3lame', '-b:a', '192k');
    } else if (format === 'flac') {
      args.push('-codec:a', 'flac');
    } else {
      args.push('-codec:a', 'pcm_s16le');
    }
    args.push(outName);

    const exitCode = await ffmpeg.exec(args);
    if (exitCode !== 0) {
      throw new Error(`Browser audio encoder exited with code ${exitCode}.`);
    }

    const outData = await ffmpeg.readFile(outName);
    const outBytes =
      outData instanceof Uint8Array
        ? new Uint8Array(outData)
        : new TextEncoder().encode(String(outData));
    const mime =
      format === 'mp3' ? 'audio/mpeg' : format === 'flac' ? 'audio/flac' : 'audio/wav';
    await triggerBrowserAudioDownload(
      new Blob([outBytes], { type: mime }),
      `${safeBase}${speedTag}.${format}`,
      mime
    );
  } finally {
    await ffmpeg.deleteFile(inputName).catch(() => {});
    await ffmpeg.deleteFile(outName).catch(() => {});
  }
}
