export interface HeroFilmVariant {
  width: number;
  height: number;
  ext?: string;
  pattern: string;
  pad: number;
  poster?: string;
  calm?: string;
}

export interface HeroFilmManifest {
  version: number;
  frameCount: number;
  fps: number;
  width: number;
  height: number;
  ext?: string;
  pattern: string;
  pad: number;
  poster: string;
  calm?: string;
  calmFrame?: number;
  mobile?: HeroFilmVariant;
}

export type HeroBeatId = 'arrival' | 'booth' | 'studio';

export interface BeatChapter {
  id: HeroBeatId;
  label: string;
  shortLabel: string;
  targetProgress: number;
}

export interface BeatState {
  opacity: number;
  translateY: number;
  interactive: boolean;
}

/** Single source of truth for chapter targets and beat handoffs. */
export const BEAT_CHAPTERS: readonly BeatChapter[] = [
  { id: 'arrival', label: '01 Arrival', shortLabel: 'Arrival', targetProgress: 0.1 },
  { id: 'booth', label: '02 Booth', shortLabel: 'Booth', targetProgress: 0.5 },
  { id: 'studio', label: '03 Mic Live', shortLabel: 'Mic live', targetProgress: 0.88 },
];

const BEAT_WINDOWS = [
  { fadeInStart: -1, holdStart: 0, holdEnd: 0.22, fadeOutEnd: 0.32, enterFrom: -14, exitTo: -14 },
  { fadeInStart: 0.36, holdStart: 0.44, holdEnd: 0.54, fadeOutEnd: 0.64, enterFrom: 18, exitTo: -14 },
  { fadeInStart: 0.68, holdStart: 0.78, holdEnd: 1.1, fadeOutEnd: 1.2, enterFrom: 20, exitTo: 0 },
] as const;

export function clampProgress(progress: number): number {
  if (!Number.isFinite(progress)) return 0;
  return Math.max(0, Math.min(1, progress));
}

export function computeBeatStates(progress: number): BeatState[] {
  const p = clampProgress(progress);
  return BEAT_WINDOWS.map((window) => {
    let opacity: number;
    let translateY: number;

    if (p <= window.fadeInStart || p >= window.fadeOutEnd) {
      opacity = 0;
      translateY = p >= window.fadeOutEnd ? window.exitTo : window.enterFrom;
    } else if (p < window.holdStart) {
      opacity = (p - window.fadeInStart) / Math.max(0.0001, window.holdStart - window.fadeInStart);
      translateY = window.enterFrom * (1 - opacity);
    } else if (p <= window.holdEnd) {
      opacity = 1;
      translateY = 0;
    } else {
      opacity = 1 - (p - window.holdEnd) / Math.max(0.0001, window.fadeOutEnd - window.holdEnd);
      translateY = window.exitTo * (1 - opacity);
    }

    const clampedOpacity = Math.max(0, Math.min(1, opacity));
    return {
      opacity: clampedOpacity,
      translateY,
      interactive: clampedOpacity >= 0.65,
    };
  });
}

export function getActiveBeatIndex(progress: number): number {
  const p = clampProgress(progress);
  return p < 0.34 ? 0 : p < 0.66 ? 1 : 2;
}

export function frameIndexForProgress(progress: number, totalFrames: number): number {
  if (totalFrames <= 1) return 0;
  const p = clampProgress(progress);
  return Math.min(totalFrames - 1, Math.max(0, Math.round(p * (totalFrames - 1))));
}

export function buildLoadWindow(center: number, totalFrames: number, radius: number): number[] {
  const indices: number[] = [];
  const safeCenter = Math.min(totalFrames - 1, Math.max(0, center));
  const safeRadius = Math.max(0, Math.floor(radius));
  indices.push(safeCenter);
  for (let offset = 1; offset <= safeRadius; offset += 1) {
    if (safeCenter - offset >= 0) indices.push(safeCenter - offset);
    if (safeCenter + offset < totalFrames) indices.push(safeCenter + offset);
  }
  return indices;
}

export function buildFrameUrl(
  index: number,
  manifest: HeroFilmManifest,
  variant: 'desktop' | 'mobile'
): string {
  const config = variant === 'mobile' && manifest.mobile ? manifest.mobile : manifest;
  const pad = config.pad ?? manifest.pad ?? 4;
  const padded = String(index + 1).padStart(pad, '0');
  const pattern = (config.pattern || manifest.pattern || 'frame_{index}.webp').replace(/^\/+/, '');
  return `/hero-frames/${pattern.replaceAll('{index}', padded)}`;
}

export function getPosterUrl(manifest: HeroFilmManifest, variant: 'desktop' | 'mobile'): string {
  const file =
    variant === 'mobile' && manifest.mobile?.poster ? manifest.mobile.poster : manifest.poster;
  return `/hero-frames/${file.replace(/^\/+/, '')}`;
}

export function getCalmUrl(manifest: HeroFilmManifest, variant: 'desktop' | 'mobile'): string {
  const mobile = manifest.mobile;
  const file =
    variant === 'mobile'
      ? mobile?.calm || mobile?.poster || manifest.calm || manifest.poster
      : manifest.calm || manifest.poster;
  return `/hero-frames/${file.replace(/^\/+/, '')}`;
}
