import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';

export interface HeroFilmManifest {
  version: number;
  frameCount: number;
  fps: number;
  width: number;
  height: number;
  ext: string;
  pattern?: string;
  pad?: number;
  poster?: string;
}

interface HeroFilmStageProps {
  renderHeadline: (filmActive: boolean) => React.ReactNode;
  midBeatSlot?: React.ReactNode;
  renderShowcase: (filmActive: boolean) => React.ReactNode;
  quickDemoAnchorLabel?: string;
}

const BEAT_CHAPTERS = [
  { id: 'arrival', label: '01 Arrival', targetProgress: 0.08 },
  { id: 'booth', label: '02 Booth', targetProgress: 0.48 },
  { id: 'studio', label: '03 Mic Live', targetProgress: 0.88 },
] as const;

const FILM_MODE_STYLE = {
  '--color-text': '#F5F7FA',
  '--color-text-secondary': 'rgba(245, 247, 250, 0.8)',
  '--color-text-tertiary': 'rgba(245, 247, 250, 0.56)',
  '--color-border': 'rgba(255, 255, 255, 0.16)',
  '--color-surface-muted': 'rgba(18, 22, 34, 0.72)',
  '--color-glass-bg': 'rgba(18, 22, 34, 0.72)',
  '--color-glass-border': 'rgba(255, 255, 255, 0.16)',
} as React.CSSProperties;

const CANVAS_BOTTOM_MASK_STYLE: React.CSSProperties = {
  maskImage: 'linear-gradient(to bottom, #000 0%, #000 88%, transparent 100%)',
  WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 88%, transparent 100%)',
};

function buildFrameUrl(index: number, manifest: HeroFilmManifest): string {
  const pad = manifest.pad ?? 4;
  const padded = String(index + 1).padStart(pad, '0');
  const ext = manifest.ext || 'webp';
  return `/hero-frames/frame_${padded}.${ext}`;
}

function buildLoadPriorityQueue(totalFrames: number): number[] {
  const added = new Uint8Array(totalFrames);
  const order: number[] = [];
  const push = (idx: number) => {
    if (idx >= 0 && idx < totalFrames && !added[idx]) {
      added[idx] = 1;
      order.push(idx);
    }
  };

  // Poster + final frame first, then coarse-to-fine strides so scrubbing is instant.
  push(0);
  push(totalFrames - 1);
  for (const stride of [12, 6, 3, 1]) {
    for (let i = 0; i < totalFrames; i += stride) {
      push(i);
    }
  }
  return order;
}

function findNearestReadyFrame(frames: Array<HTMLImageElement | null>, targetIdx: number): number {
  if (frames[targetIdx]) return targetIdx;
  const maxOffset = frames.length;
  for (let offset = 1; offset < maxOffset; offset += 1) {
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
  canvasHeight: number
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih || !canvasWidth || !canvasHeight) return;

  const scale = Math.max(canvasWidth / iw, canvasHeight / ih);
  const drawW = iw * scale;
  const drawH = ih * scale;
  const alignX = canvasWidth < canvasHeight ? 0.52 : 0.5;
  const offsetX = (canvasWidth - drawW) * alignX;
  const offsetY = (canvasHeight - drawH) * 0.48;

  ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

function computeBandOpacity(
  p: number,
  fadeInStart: number,
  holdStart: number,
  holdEnd: number,
  fadeOutEnd: number
): number {
  if (p <= fadeInStart || p >= fadeOutEnd) return 0;
  if (p >= holdStart && p <= holdEnd) return 1;
  if (p < holdStart) {
    return (p - fadeInStart) / Math.max(0.0001, holdStart - fadeInStart);
  }
  return 1 - (p - holdEnd) / Math.max(0.0001, fadeOutEnd - holdEnd);
}

export const HeroFilmStage: React.FC<HeroFilmStageProps> = ({
  renderHeadline,
  midBeatSlot,
  renderShowcase,
  quickDemoAnchorLabel = 'Hear Live Samples',
}) => {
  const [manifest, setManifest] = useState<HeroFilmManifest | null>(null);
  const [posterReady, setPosterReady] = useState(false);
  const [activeBeatIdx, setActiveBeatIdx] = useState(0);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false
  );

  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const beat0Ref = useRef<HTMLDivElement | null>(null);
  const beat1Ref = useRef<HTMLDivElement | null>(null);
  const beat2Ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/hero-frames/manifest.json', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) return null;
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('json')) return null;
        return (await res.json()) as Partial<HeroFilmManifest>;
      })
      .then((data) => {
        if (data && typeof data.frameCount === 'number' && data.frameCount >= 2) {
          setManifest({
            version: data.version ?? 1,
            frameCount: data.frameCount,
            fps: data.fps ?? 24,
            width: data.width ?? 1280,
            height: data.height ?? 720,
            ext: data.ext ?? 'webp',
            pattern: data.pattern,
            pad: data.pad ?? 4,
            poster: data.poster,
          });
        }
      })
      .catch(() => {
        // Optional hero film asset pack not extracted yet; fallback studio stage stays active.
      });

    return () => controller.abort();
  }, []);

  const filmActive = Boolean(manifest && manifest.frameCount >= 2 && !reducedMotion);

  // Preload & drive the 120fps scroll-scrubbed canvas whenever manifest frames exist.
  useEffect(() => {
    if (!manifest || manifest.frameCount < 2) return undefined;

    let cancelled = false;
    const totalFrames = manifest.frameCount;
    const loadedImages: Array<HTMLImageElement | null> = new Array(totalFrames).fill(null);

    let lastDrawnIdx = -1;
    let lastDrawnCanvasKey = '';
    let smoothedProgress = 0;
    let rawProgress = 0;
    let isStageVisible = true;
    let lastFrameTime = performance.now();
    let rafId = 0;
    let lastBeatIdxReported = 0;

    // Cache hero geometry metrics so the rAF loop performs zero DOM layout reads per frame.
    let cachedStartY = 0;
    let cachedRunwaySpan = 1;

    const updateGeometryMetrics = () => {
      const sectionEl = sectionRef.current;
      if (!sectionEl) return;
      const rect = sectionEl.getBoundingClientRect();
      cachedStartY = rect.top + window.scrollY;
      cachedRunwaySpan = Math.max(1, sectionEl.offsetHeight - window.innerHeight);
    };

    const syncCanvasBackingStore = (): { ctx: CanvasRenderingContext2D; w: number; h: number } | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return null;
      return { ctx, w: targetW, h: targetH };
    };

    const applyBeatLayerStyle = (el: HTMLDivElement | null, opacity: number, translateYPx: number) => {
      if (!el) return;
      const clamped = Math.max(0, Math.min(1, opacity));
      el.style.opacity = clamped.toFixed(3);
      el.style.transform = `translate3d(0, ${translateYPx.toFixed(1)}px, 0)`;
      el.style.pointerEvents = clamped > 0.35 ? 'auto' : 'none';
      el.style.visibility = clamped < 0.02 ? 'hidden' : 'visible';
    };

    const updateBeatDom = (p: number) => {
      if (reducedMotion) return;
      const b0 = computeBandOpacity(p, -0.05, 0.0, 0.24, 0.38);
      const b1 = computeBandOpacity(p, 0.32, 0.42, 0.58, 0.7);
      const b2 = computeBandOpacity(p, 0.64, 0.76, 1.05, 1.15);

      applyBeatLayerStyle(beat0Ref.current, b0, (1 - b0) * -14);
      applyBeatLayerStyle(beat1Ref.current, b1, (0.5 - p) * 24);
      applyBeatLayerStyle(beat2Ref.current, b2, (1 - b2) * 18);
    };

    const syncActiveBeatFromProgress = (p: number) => {
      if (reducedMotion) return;
      const nextBeat = p < 0.34 ? 0 : p < 0.66 ? 1 : 2;
      if (nextBeat !== lastBeatIdxReported) {
        lastBeatIdxReported = nextBeat;
        setActiveBeatIdx(nextBeat);
      }
    };

    const drawFrameIfNeeded = (targetIdx: number, force = false) => {
      const surface = syncCanvasBackingStore();
      if (!surface) return;

      const readyIdx = findNearestReadyFrame(loadedImages, targetIdx);
      if (readyIdx < 0) return;

      const img = loadedImages[readyIdx];
      if (!img) return;

      const sizeKey = `${surface.w}x${surface.h}`;
      if (!force && readyIdx === lastDrawnIdx && sizeKey === lastDrawnCanvasKey) {
        return;
      }

      drawCoverFrame(surface.ctx, img, surface.w, surface.h);
      lastDrawnIdx = readyIdx;
      lastDrawnCanvasKey = sizeKey;
    };

    const computeScrollProgress = (): number => {
      if (reducedMotion) return 0;
      const scrolled = window.scrollY - cachedStartY;
      return Math.max(0, Math.min(1, scrolled / cachedRunwaySpan));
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

      const frameIdx = Math.min(
        totalFrames - 1,
        Math.max(0, Math.round(smoothedProgress * (totalFrames - 1)))
      );

      drawFrameIfNeeded(frameIdx);
      updateBeatDom(smoothedProgress);
      syncActiveBeatFromProgress(smoothedProgress);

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
      const frameIdx = Math.min(
        totalFrames - 1,
        Math.max(0, Math.round(smoothedProgress * (totalFrames - 1)))
      );
      drawFrameIfNeeded(frameIdx, true);
    };

    const handleVisibility = () => {
      if (!document.hidden && isStageVisible) {
        scheduleTick();
      }
    };

    updateGeometryMetrics();
    rawProgress = computeScrollProgress();
    smoothedProgress = rawProgress;
    updateBeatDom(smoothedProgress);
    if (smoothedProgress >= 0.34) {
      scheduleTick();
    }

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => handleResize())
        : null;
    if (resizeObserver && sectionRef.current) {
      resizeObserver.observe(sectionRef.current);
    }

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

    if (intersectionObserver && sectionRef.current) {
      intersectionObserver.observe(sectionRef.current);
    }

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);

    // Concurrent progressive keyframe loader (single poster only under reduced motion).
    const queue = reducedMotion ? [0] : buildLoadPriorityQueue(totalFrames);
    let cursor = 0;
    const maxWorkers = reducedMotion ? 1 : 6;

    const loadWorker = async () => {
      while (!cancelled && cursor < queue.length) {
        const frameIdx = queue[cursor];
        cursor += 1;
        await new Promise<void>((resolve) => {
          const img = new Image();
          img.decoding = 'async';
          img.onload = () => {
            if (!cancelled) {
              loadedImages[frameIdx] = img;
              if (frameIdx === 0) {
                setPosterReady(true);
              }
              const targetIdx = Math.min(
                totalFrames - 1,
                Math.max(0, Math.round(smoothedProgress * (totalFrames - 1)))
              );
              if (frameIdx === targetIdx || lastDrawnIdx < 0) {
                drawFrameIfNeeded(targetIdx, true);
              }
            }
            resolve();
          };
          img.onerror = () => resolve();
          img.src = buildFrameUrl(frameIdx, manifest);
        });
      }
    };

    for (let w = 0; w < maxWorkers; w += 1) {
      void loadWorker();
    }

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [manifest, reducedMotion]);

  const scrollToProgress = (targetProgress: number) => {
    const sectionEl = sectionRef.current;
    if (!sectionEl) return;
    const rect = sectionEl.getBoundingClientRect();
    const startY = rect.top + window.scrollY;
    const span = Math.max(0, sectionEl.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: startY + span * targetProgress,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  };

  if (filmActive) {
    return (
      <section ref={sectionRef} id="top" className="relative w-full h-[280svh] -mt-14">
        <div
          style={FILM_MODE_STYLE}
          className="sticky top-0 h-[100svh] w-full overflow-hidden text-[#F5F7FA]"
        >
          {/* Video Canvas + Scrims masked smoothly into page atmosphere along bottom edge */}
          <div style={CANVAS_BOTTOM_MASK_STYLE} className="absolute inset-0 bg-[#090A0F]">
            <canvas
              ref={canvasRef}
              aria-hidden="true"
              className="absolute inset-0 w-full h-full block pointer-events-none select-none"
            />

            {!posterReady && (
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_70%_55%_at_58%_42%,rgba(10,132,255,0.22),rgba(9,10,15,0.92)_72%)]"
              />
            )}

            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none bg-gradient-to-r from-[#090A0F]/84 via-[#090A0F]/24 to-transparent"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none bg-gradient-to-t from-[#090A0F]/84 via-transparent to-[#090A0F]/38"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none opacity-[0.04]"
              style={{
                backgroundImage:
                  'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 180 180\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'n\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.85\' numOctaves=\'3\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23n)\'/%3E%3C/svg%3E")',
              }}
            />
          </div>

          {/* Pinned Choreography Container */}
          <div className="relative z-10 h-full max-w-300 mx-auto px-4 sm:px-6 pt-24 pb-10 flex flex-col justify-center">
            {/* Beat 0: Arrival Headline + CTAs */}
            <div
              ref={beat0Ref}
              className="w-full max-w-lg sm:max-w-xl flex flex-col items-start text-left gap-5 will-change-transform"
            >
              {renderHeadline(true)}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => scrollToProgress(0.86)}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium bg-white/10 hover:bg-white/16 border border-white/16 backdrop-blur-md text-white transition-colors cursor-pointer"
                >
                  <span>{quickDemoAnchorLabel}</span>
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] uppercase tracking-[0.18em] text-white/60 font-medium hidden sm:inline">
                  Scroll to enter the booth
                </span>
              </div>
            </div>

            {/* Beat 1: Studio Booth Engineering Callout */}
            {midBeatSlot && (
              <div
                ref={beat1Ref}
                style={{ opacity: 0, visibility: 'hidden', pointerEvents: 'none' }}
                className="absolute left-4 sm:left-6 right-4 sm:right-auto bottom-10 sm:bottom-14 max-w-md will-change-transform"
              >
                {midBeatSlot}
              </div>
            )}

            {/* Beat 2: Live Studio Mic Interactive Audio Card */}
            <div
              ref={beat2Ref}
              style={{ opacity: 0, visibility: 'hidden', pointerEvents: 'none' }}
              className="absolute inset-x-4 sm:inset-x-6 bottom-6 sm:bottom-9 max-w-xl mx-auto will-change-transform"
            >
              {renderShowcase(true)}
            </div>
          </div>

          {/* Interactive Chapter Jump Rail */}
          <nav
            aria-label="Hero scene progression"
            className="hidden md:flex flex-col gap-2 absolute right-6 top-1/2 -translate-y-1/2 z-20"
          >
            {BEAT_CHAPTERS.map((chapter, idx) => {
              const active = idx === activeBeatIdx;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => scrollToProgress(chapter.targetProgress)}
                  className={`flex items-center justify-end gap-2.5 text-[11px] font-medium tracking-[0.16em] uppercase transition-colors cursor-pointer ${
                    active ? 'text-white' : 'text-white/45 hover:text-white/80'
                  }`}
                >
                  <span>{chapter.label}</span>
                  <span
                    className={`h-1.5 rounded-full transition-all ${
                      active ? 'w-6 bg-[#0A84FF]' : 'w-2 bg-white/30'
                    }`}
                  />
                </button>
              );
            })}
          </nav>
        </div>
      </section>
    );
  }

  // Fallback / Reduced Motion Studio Stage (Single Viewport Architectural Stage)
  return (
    <section
      ref={sectionRef}
      id="top"
      className="relative max-w-300 mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-2 flex flex-col items-center text-center gap-6"
    >
      {manifest && manifest.frameCount >= 2 ? (
        <div
          aria-hidden="true"
          className="w-full max-w-4xl mb-2 rounded-3xl overflow-hidden border border-(--color-border) relative aspect-[16/7] bg-[#090A0F]"
        >
          <canvas ref={canvasRef} className="w-full h-full block" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#090A0F]/60 via-transparent to-transparent" />
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-2 -z-10 h-112 rounded-[2.5rem] overflow-hidden opacity-85"
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_62%_50%_at_50%_18%,rgba(10,132,255,0.14),transparent_72%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_24%_72%,rgba(94,92,230,0.08),transparent_58%)]" />
        </div>
      )}

      {renderHeadline(false)}
      <div className="w-full max-w-180 mt-2">{renderShowcase(false)}</div>
    </section>
  );
};
