import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import heroFilmManifest from '../../data/hero-film-manifest.json';
import {
  BEAT_CHAPTERS,
  buildFrameUrl,
  buildLoadWindow,
  clampProgress,
  computeBeatStates,
  frameIndexForProgress,
  getActiveBeatIndex,
  getCalmUrl,
  getPosterUrl,
  type HeroFilmManifest,
} from './heroFilm';

interface HeroFilmStageProps {
  renderHeadline: (filmActive: boolean) => React.ReactNode;
  renderBoothCallout: (filmActive: boolean) => React.ReactNode;
  renderShowcase: (filmActive: boolean) => React.ReactNode;
  ambientPlaying?: boolean;
}

const HERO_MANIFEST = heroFilmManifest as HeroFilmManifest;
const POSTER = {
  desktop: getPosterUrl(HERO_MANIFEST, 'desktop'),
  mobile: getPosterUrl(HERO_MANIFEST, 'mobile'),
};
const CALM = {
  desktop: getCalmUrl(HERO_MANIFEST, 'desktop'),
  mobile: getCalmUrl(HERO_MANIFEST, 'mobile'),
};

const FILM_MODE_STYLE = {
  '--color-text': '#F5F7FA',
  '--color-text-secondary': 'rgba(245, 247, 250, 0.82)',
  '--color-text-tertiary': 'rgba(245, 247, 250, 0.62)',
  '--color-border': 'rgba(255, 255, 255, 0.16)',
  '--color-surface-muted': 'rgba(18, 22, 34, 0.82)',
  '--color-glass-bg': 'rgba(18, 22, 34, 0.82)',
  '--color-glass-border': 'rgba(255, 255, 255, 0.16)',
} as React.CSSProperties;

const CANVAS_BOTTOM_MASK_STYLE: React.CSSProperties = {
  maskImage: 'linear-gradient(to bottom, #000 0%, #000 90%, transparent 100%)',
  WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 90%, transparent 100%)',
};

const HIDDEN_BEAT_STYLE: React.CSSProperties = {
  opacity: 0,
  visibility: 'hidden',
  pointerEvents: 'none',
};

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}

function findNearestReadyFrame(frames: Array<HTMLImageElement | null>, targetIdx: number): number {
  if (frames[targetIdx]) return targetIdx;
  for (let offset = 1; offset < frames.length; offset += 1) {
    const down = targetIdx - offset;
    if (down >= 0 && frames[down]) return down;
    const up = targetIdx + offset;
    if (up < frames.length && frames[up]) return up;
  }
  return -1;
}

function drawCoverFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  canvasWidth: number,
  canvasHeight: number,
  portraitSource: boolean
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih || !canvasWidth || !canvasHeight) return;

  const scale = Math.max(canvasWidth / iw, canvasHeight / ih);
  const drawW = iw * scale;
  const drawH = ih * scale;
  const alignX = portraitSource ? 0.5 : canvasWidth < canvasHeight ? 0.52 : 0.5;
  const offsetX = (canvasWidth - drawW) * alignX;
  const offsetY = (canvasHeight - drawH) * (portraitSource ? 0.46 : 0.48);

  ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

export const HeroFilmStage: React.FC<HeroFilmStageProps> = ({
  renderHeadline,
  renderBoothCallout,
  renderShowcase,
  ambientPlaying = false,
}) => {
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  const [readyCanvasKey, setReadyCanvasKey] = useState('');
  const [activeBeatIdx, setActiveBeatIdx] = useState(0);
  const compactViewport = useMediaQuery('(max-width: 767px)');
  const frameVariant = compactViewport ? 'mobile' : 'desktop';

  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const beat0Ref = useRef<HTMLDivElement | null>(null);
  const beat1Ref = useRef<HTMLDivElement | null>(null);
  const beat2Ref = useRef<HTMLDivElement | null>(null);
  const endBlendRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const filmActive = HERO_MANIFEST.frameCount >= 2 && !reducedMotion;
  const canvasKey = `${frameVariant}:${filmActive ? 'film' : 'idle'}`;
  const canvasReady = readyCanvasKey === canvasKey;

  // Poster-first, windowed frame loader. Only the current frame's neighbourhood and
  // a few chapter anchors are requested, so the full film never loads up front.
  useEffect(() => {
    if (!filmActive) {
      return undefined;
    }

    let cancelled = false;
    const totalFrames = HERO_MANIFEST.frameCount;
    const loadedImages: Array<HTMLImageElement | null> = new Array(totalFrames).fill(null);
    const requested = new Uint8Array(totalFrames);
    let queue: number[] = [];
    let activeLoads = 0;
    let currentTarget = 0;
    let lastWindowCenter = -1;
    let lastDrawnIdx = -1;
    let canvasW = 0;
    let canvasH = 0;
    let ctx: CanvasRenderingContext2D | null = null;
    let smoothedProgress = 0;
    let rawProgress = 0;
    let isStageVisible = true;
    let lastFrameTime = performance.now();
    let rafId = 0;
    let lastBeatIdxReported = 0;
    let cachedStartY = 0;
    let cachedRunwaySpan = 1;
    let posterFrameShown = false;

    const MAX_ACTIVE = frameVariant === 'mobile' ? 3 : 4;
    const EVICT_RADIUS = 10;

    const updateGeometryMetrics = () => {
      const sectionEl = sectionRef.current;
      if (!sectionEl) return;
      const rect = sectionEl.getBoundingClientRect();
      cachedStartY = rect.top + window.scrollY;
      cachedRunwaySpan = Math.max(1, sectionEl.offsetHeight - window.innerHeight);
    };

    const resizeCanvasBackingStore = (): boolean => {
      const canvas = canvasRef.current;
      if (!canvas) return false;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      let changed = false;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        changed = true;
      }
      if (!ctx) ctx = canvas.getContext('2d', { alpha: false });
      canvasW = targetW;
      canvasH = targetH;
      if (changed) lastDrawnIdx = -1;
      return changed;
    };

    const applyBeatLayerStyle = (el: HTMLDivElement | null, index: number) => {
      if (!el) return;
      const state = computeBeatStates(smoothedProgress)[index];
      if (!state) return;
      el.style.opacity = state.opacity.toFixed(3);
      el.style.transform = `translate3d(0, ${state.translateY.toFixed(1)}px, 0)`;
      el.style.pointerEvents = state.interactive ? 'auto' : 'none';
      el.style.visibility = state.opacity > 0.01 ? 'visible' : 'hidden';
    };

    const updateBeatDom = () => {
      applyBeatLayerStyle(beat0Ref.current, 0);
      applyBeatLayerStyle(beat1Ref.current, 1);
      applyBeatLayerStyle(beat2Ref.current, 2);
      const blend = endBlendRef.current;
      if (blend) blend.style.opacity = clampProgress((smoothedProgress - 0.88) / 0.12).toFixed(3);
    };

    const syncActiveBeatFromProgress = () => {
      const nextBeat = getActiveBeatIndex(smoothedProgress);
      if (nextBeat !== lastBeatIdxReported) {
        lastBeatIdxReported = nextBeat;
        setActiveBeatIdx(nextBeat);
      }
    };

    const drawFrameIfNeeded = (targetIdx: number, force = false) => {
      if (!ctx || !canvasW || !canvasH) return;
      const readyIdx = findNearestReadyFrame(loadedImages, targetIdx);
      if (readyIdx < 0) return;
      const img = loadedImages[readyIdx];
      if (!img) return;
      if (!force && readyIdx === lastDrawnIdx) return;

      drawCoverFrame(ctx, img, canvasW, canvasH, frameVariant === 'mobile');
      lastDrawnIdx = readyIdx;
      if (!posterFrameShown) {
        posterFrameShown = true;
        setReadyCanvasKey(canvasKey);
      }
    };

    const computeScrollProgress = (): number => {
      const scrolled = window.scrollY - cachedStartY;
      return clampProgress(scrolled / cachedRunwaySpan);
    };

    const pumpQueue = () => {
      while (!cancelled && activeLoads < MAX_ACTIVE && queue.length > 0) {
        queue.sort((a, b) => Math.abs(a - currentTarget) - Math.abs(b - currentTarget));
        const idx = queue.shift();
        if (idx === undefined || loadedImages[idx]) continue;
        activeLoads += 1;
        const img = new Image();
        img.decoding = 'async';
        const settle = () => {
          activeLoads = Math.max(0, activeLoads - 1);
          if (cancelled) return;
          const target = frameIndexForProgress(smoothedProgress, totalFrames);
          drawFrameIfNeeded(target);
          pumpQueue();
        };
        img.onload = () => {
          if (cancelled) return;
          loadedImages[idx] = img;
          settle();
        };
        img.onerror = () => {
          settle();
        };
        img.src = buildFrameUrl(idx, HERO_MANIFEST, frameVariant);
      }
    };

    const queueFrame = (idx: number) => {
      if (idx < 0 || idx >= totalFrames || requested[idx] || loadedImages[idx]) return;
      requested[idx] = 1;
      queue.push(idx);
    };

    const requestWindow = (center: number, radius: number) => {
      if (cancelled) return;
      currentTarget = Math.min(totalFrames - 1, Math.max(0, center));
      queue = queue.filter((idx) => {
        if (Math.abs(idx - currentTarget) > radius + 2) {
          requested[idx] = 0;
          return false;
        }
        return true;
      });
      // Keep decoded memory bounded during a full-film scrub; distant frames stay in the HTTP cache.
      for (let idx = 0; idx < totalFrames; idx += 1) {
        if (loadedImages[idx] && Math.abs(idx - currentTarget) > EVICT_RADIUS) {
          loadedImages[idx] = null;
          requested[idx] = 0;
          if (lastDrawnIdx === idx) lastDrawnIdx = -1;
        }
      }
      for (const idx of buildLoadWindow(currentTarget, totalFrames, radius)) queueFrame(idx);
      pumpQueue();
    };

    const tick = (now: number) => {
      if (cancelled) return;
      rafId = 0;
      if (!isStageVisible || document.hidden) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;
      rawProgress = computeScrollProgress();
      const diff = rawProgress - smoothedProgress;
      if (Math.abs(diff) < 0.0004) {
        smoothedProgress = rawProgress;
      } else {
        smoothedProgress += diff * (1 - Math.exp(-dt * 11));
      }

      const frameIdx = frameIndexForProgress(smoothedProgress, totalFrames);
      if (frameIdx !== lastWindowCenter) {
        lastWindowCenter = frameIdx;
        requestWindow(frameIdx, 3);
      }
      drawFrameIfNeeded(frameIdx);
      updateBeatDom();
      syncActiveBeatFromProgress();

      if (Math.abs(rawProgress - smoothedProgress) >= 0.0004) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const scheduleTick = () => {
      if (cancelled || rafId || !isStageVisible || document.hidden) return;
      lastFrameTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const handleScroll = () => {
      scheduleTick();
    };

    const handleResize = () => {
      updateGeometryMetrics();
      resizeCanvasBackingStore();
      rawProgress = computeScrollProgress();
      smoothedProgress = rawProgress;
      const frameIdx = frameIndexForProgress(smoothedProgress, totalFrames);
      lastWindowCenter = frameIdx;
      requestWindow(frameIdx, 3);
      drawFrameIfNeeded(frameIdx, true);
      updateBeatDom();
      syncActiveBeatFromProgress();
    };

    const handleVisibility = () => {
      if (!document.hidden && isStageVisible) scheduleTick();
    };

    updateGeometryMetrics();
    resizeCanvasBackingStore();
    rawProgress = computeScrollProgress();
    smoothedProgress = rawProgress;
    const initialTarget = frameIndexForProgress(smoothedProgress, totalFrames);
    lastBeatIdxReported = getActiveBeatIndex(smoothedProgress);
    setActiveBeatIdx(lastBeatIdxReported);
    updateBeatDom();
    lastWindowCenter = initialTarget;

    // Poster neighbourhood only. Chapter targets and everything else are fetched on approach.
    requestWindow(initialTarget, 1);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => handleResize())
        : null;
    if (resizeObserver && sectionRef.current) resizeObserver.observe(sectionRef.current);

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const visible = entries.some((entry) => entry.isIntersecting);
              isStageVisible = visible;
              if (visible) {
                scheduleTick();
              } else if (rafId) {
                window.cancelAnimationFrame(rafId);
                rafId = 0;
              }
            },
            { threshold: 0.01 }
          )
        : null;
    if (intersectionObserver && sectionRef.current) intersectionObserver.observe(sectionRef.current);

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [filmActive, frameVariant, canvasKey]);

  const scrollToProgress = useCallback((targetProgress: number) => {
    const sectionEl = sectionRef.current;
    if (!sectionEl) return;
    const rect = sectionEl.getBoundingClientRect();
    const startY = rect.top + window.scrollY;
    const span = Math.max(0, sectionEl.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: startY + span * targetProgress,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  }, [reducedMotion]);

  const handleStageClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    const jump = target?.closest<HTMLElement>('[data-hero-jump]');
    if (!jump) return;
    const chapter = BEAT_CHAPTERS.find((item) => item.id === jump.dataset.heroJump);
    if (chapter) scrollToProgress(chapter.targetProgress);
  };

  if (filmActive) {
    return (
      <section
        ref={sectionRef}
        id="top"
        data-hero-mode="film"
        className="relative w-full h-[280svh] -mt-14"
      >
        <div
          data-playing={ambientPlaying ? 'true' : 'false'}
          onClick={handleStageClick}
          style={FILM_MODE_STYLE}
          className="sticky top-0 h-[100svh] w-full overflow-hidden bg-[#090A0F] text-[#F5F7FA]"
        >
          {/* Poster is the real LCP; the canvas fades in only after a frame is ready. */}
          <div style={CANVAS_BOTTOM_MASK_STYLE} className="absolute inset-0 bg-[#090A0F]">
            <picture>
              <source media="(max-width: 767px)" srcSet={POSTER.mobile} type="image/webp" />
              <img
                src={POSTER.desktop}
                alt=""
                aria-hidden="true"
                fetchPriority="high"
                decoding="async"
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover pointer-events-none select-none"
              />
            </picture>
            <canvas
              ref={canvasRef}
              aria-hidden="true"
              className={`absolute inset-0 h-full w-full block pointer-events-none select-none transition-opacity duration-500 ${
                canvasReady ? 'opacity-100' : 'opacity-0'
              }`}
            />

            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none bg-gradient-to-r from-[#090A0F]/90 via-[#090A0F]/38 to-transparent"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none bg-gradient-to-t from-[#090A0F]/88 via-[#090A0F]/5 to-[#090A0F]/55"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none opacity-[0.04]"
              style={{
                backgroundImage:
                  'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 180 180\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'n\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.85\' numOctaves=\'3\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23n)\'/%3E%3C/svg%3E")',
              }}
            />
            <div aria-hidden="true" className="hero-ambient-glow" />
          </div>

          {/* Fade into the page background so Frost and Obsidian both join without a hard seam. */}
          <div
            ref={endBlendRef}
            aria-hidden="true"
            style={{ opacity: 0 }}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-24 bg-gradient-to-b from-transparent to-[var(--color-bg)]"
          />

          <div className="relative z-10 h-full max-w-300 mx-auto px-4 sm:px-6 pt-24 pb-10 md:pb-14 flex flex-col justify-center">
            <div
              ref={beat0Ref}
              data-keep
              className="w-full max-w-lg sm:max-w-2xl flex flex-col items-start text-left gap-5"
            >
              {renderHeadline(true)}
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-white/72 font-medium">
                <ArrowDown className="w-3.5 h-3.5 text-[#78B6FF]" aria-hidden="true" />
                <span>Scroll to enter the booth</span>
              </div>
            </div>

            <div
              ref={beat1Ref}
              data-keep
              style={HIDDEN_BEAT_STYLE}
              className="absolute left-4 right-4 sm:left-6 sm:right-auto bottom-8 sm:bottom-14 max-w-md mx-auto sm:mx-0 z-10"
            >
              {renderBoothCallout(true)}
            </div>

            <div
              ref={beat2Ref}
              data-keep
              style={HIDDEN_BEAT_STYLE}
              className="absolute inset-x-4 sm:inset-x-6 bottom-5 sm:bottom-9 max-w-xl md:max-w-[32rem] xl:max-w-xl mx-auto z-20"
            >
              {renderShowcase(true)}
            </div>
          </div>

          <nav
            aria-label="Hero scene progression"
            className="absolute z-30 right-3 top-[64px] md:top-1/2 md:right-5 md:-translate-y-1/2"
          >
            <div className="flex flex-row md:flex-col gap-0.5 md:gap-1 rounded-2xl border border-white/12 bg-[#090A0F]/84 p-1 md:p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.38)]">
              {BEAT_CHAPTERS.map((chapter, idx) => {
                const active = idx === activeBeatIdx;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => scrollToProgress(chapter.targetProgress)}
                    aria-current={active ? 'step' : undefined}
                    className={`voicey-focus-ring min-h-[44px] rounded-xl px-2.5 sm:px-3 inline-flex items-center justify-end gap-2 text-[11px] md:text-[11.5px] font-semibold tracking-[0.12em] uppercase transition-colors cursor-pointer ${
                      active
                        ? 'bg-white/12 text-white'
                        : 'text-white/72 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <span className="hidden sm:inline">{chapter.label}</span>
                    <span className="sm:hidden">{chapter.shortLabel}</span>
                    <span
                      aria-hidden="true"
                      className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ${
                        active ? 'w-5 bg-[#4FA3FF]' : 'w-1.5 bg-white/35'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </nav>
        </div>
      </section>
    );
  }

  // Calm / reduced-motion studio stage: complete, themed, and composed for reading.
  return (
    <section
      ref={sectionRef}
      id="top"
      data-hero-mode="calm"
      className="relative max-w-300 mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-2"
    >
      <div className="grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] gap-7 lg:gap-12 items-center">
        <div data-keep className="order-1 min-w-0 flex flex-col items-start text-left">
          {renderHeadline(false)}
        </div>
        <div className="order-2 relative overflow-hidden rounded-[28px] border border-(--color-border) bg-[#090A0F] shadow-[var(--glass-shadow)] aspect-[16/10] sm:aspect-[16/9]">
          <picture>
            <source media="(max-width: 767px)" srcSet={CALM.mobile} type="image/webp" />
            <img
              src={CALM.desktop}
              alt="A suited, ram-headed performer standing at a studio microphone."
              fetchPriority="high"
              decoding="async"
              draggable={false}
              className="absolute inset-0 h-full w-full object-cover object-[52%_45%] select-none"
            />
          </picture>
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#090A0F]/45 via-transparent to-transparent"
          />
        </div>
      </div>

      <div className="mt-8 lg:mt-10 grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] gap-5 lg:gap-6 items-start">
        <div id="hero-showcase" className="w-full min-w-0">
          {renderShowcase(false)}
        </div>
        <div data-keep className="w-full min-w-0">
          {renderBoothCallout(false)}
        </div>
      </div>
    </section>
  );
};
