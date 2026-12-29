import React, { useEffect, useRef } from 'react';
import type { VoiceyTheme } from '../../stores/useThemeStore';

interface Speck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  thick: number;
  rot: number;
  spin: number;
  color: string;
  alpha: number;
  phase: number;
  seed: number;
}

const OBSIDIAN_COLORS = ['#6FA8FF', '#3D6BFF', '#9CC2FF', '#7CC4FF'] as const;
const FROST_COLORS = ['#0A84FF', '#005AB3', '#5AB0FF', '#2E95FF'] as const;
const MAX_DPR = 2;

function makeSpeck(i: number, color: string, alphaScale: number): Speck {
  const r = (n: number) => {
    const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  return {
    x: r(1),
    y: r(2),
    vx: (r(5) - 0.5) * 0.08,
    vy: -(0.02 + r(6) * 0.07),
    len: 5 + r(7) * 9,
    thick: 1.2 + r(8) * 1.9,
    rot: r(9) * Math.PI,
    spin: (r(10) - 0.5) * 0.5,
    color,
    alpha: Math.min(1, (0.2 + r(11) * 0.34) * alphaScale),
    phase: r(12) * Math.PI * 2,
    seed: r(13),
  };
}

interface ConfettiCanvasProps {
  theme: VoiceyTheme;
  active: boolean;
  className?: string;
}

export const ConfettiCanvas: React.FC<ConfettiCanvasProps> = ({ theme, active, className = '' }) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const colors = theme === 'frost' ? FROST_COLORS : OBSIDIAN_COLORS;
    const alphaScale = theme === 'frost' ? 0.72 : 1;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let specks: Speck[] = [];
    let raf = 0;
    let last = performance.now();
    let t = 0;
    let visible = true;
    let pointerMoved = false;
    const pointer = { x: 0.72, y: 0.62 };
    const ring = { x: 0.72, y: 0.58 };
    const motionQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let reduced = motionQuery?.matches ?? false;

    const build = () => {
      const count = reduced
        ? 46
        : Math.round(Math.min(120, Math.max(48, (width * height) / 14000)));
      specks = [];
      for (let i = 0; i < count; i += 1) {
        const bias = Math.sin((i + 1) * 91.7) * 0.5 + 0.5;
        const color = bias > 0.86 ? colors[3] : colors[Math.floor(bias * 3) % 3]!;
        specks.push(makeSpeck(i + 1, color, alphaScale));
      }
    };

    const drawFrame = (dt: number) => {
      ctx.clearRect(0, 0, width, height);
      const scale = Math.min(width, height) / 900;
      const step = Math.min(dt, 0.05);
      const moving = active && !reduced;

      ring.x += (pointer.x - ring.x) * 0.06;
      ring.y += (pointer.y - ring.y) * 0.06;

      if (moving) t += step;

      for (const s of specks) {
        if (moving) {
          s.x += s.vx * step * 0.12;
          s.y += s.vy * step * 0.12;
          s.rot += s.spin * step;
          if (s.y < -0.04) s.y = 1.04;
          if (s.x < -0.04) s.x = 1.04;
          if (s.x > 1.04) s.x = -0.04;
        }
        const bx = s.x * width;
        const by = s.y * height;

        const px = (0.72 + Math.sin(t * 0.12) * 0.04) * width;
        const py = 0.86 * height;
        const pulse = (t * 0.16) % 1;
        const ringR = (0.1 + pulse * 0.62) * Math.min(width, height);
        const dx = bx - px;
        const dy = by - py;
        const dist = Math.hypot(dx, dy);
        const band = Math.exp(-Math.pow((dist - ringR) / 46, 2));

        const cx = ring.x * width;
        const cy = ring.y * height;
        const cdx = bx - cx;
        const cdy = by - cy;
        const cdist = Math.hypot(cdx, cdy) || 1;
        const cBand = pointerMoved ? Math.exp(-Math.pow((cdist - 90) / 34, 2)) * 1.1 : 0;

        let ox = 0;
        let oy = 0;
        if (moving) {
          const push = band * 24 + cBand * 14;
          if (dist > 0.001) {
            ox += (dx / dist) * push * 0.45;
            oy += (dy / dist) * push * 0.45;
          }
          if (pointerMoved) {
            ox += (cdx / cdist) * cBand * 9;
            oy += (cdy / cdist) * cBand * 9;
          }
        }

        const twinkle = moving ? 0.82 + Math.sin(t * 0.9 + s.phase) * 0.18 : 1;

        ctx.save();
        ctx.translate(bx + ox, by + oy);
        ctx.rotate(s.rot + (moving ? Math.sin(t * 0.4 + s.phase) * 0.15 : 0));
        ctx.globalAlpha = Math.min(1, s.alpha * twinkle);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.thick * Math.max(0.7, scale);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo((-s.len * scale) / 2, 0);
        ctx.lineTo((s.len * scale) / 2, 0);
        ctx.stroke();
        ctx.restore();
      }
    };

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
      drawFrame(0);
    };

    const loop = (now: number) => {
      raf = 0;
      if (!active || reduced || !visible || document.hidden) return;
      const dt = (now - last) / 1000;
      last = now;
      drawFrame(dt);
      raf = window.requestAnimationFrame(loop);
    };

    const schedule = () => {
      if (raf || !active || reduced || !visible || document.hidden) return;
      last = performance.now();
      raf = window.requestAnimationFrame(loop);
    };

    const stop = () => {
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        stop();
      } else {
        drawFrame(0);
        schedule();
      }
    };

    const onMotionChange = (event: MediaQueryListEvent) => {
      reduced = event.matches;
      stop();
      build();
      drawFrame(0);
      schedule();
    };

    resize();

    if (active && !reduced) {
      schedule();
    } else {
      drawFrame(0);
    }

    const ro = new ResizeObserver(() => {
      resize();
      schedule();
    });
    ro.observe(wrap);

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = Boolean(entry?.isIntersecting);
        if (visible) {
          last = performance.now();
          schedule();
        } else {
          stop();
        }
      },
      { threshold: 0.01 }
    );
    io.observe(wrap);

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const rect = wrap.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      pointer.y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      pointerMoved = true;
    };
    const onLeave = () => {
      pointerMoved = false;
    };

    window.addEventListener('pointermove', onPointer, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    document.addEventListener('visibilitychange', onVisibility);
    motionQuery?.addEventListener('change', onMotionChange);

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      motionQuery?.removeEventListener('change', onMotionChange);
    };
  }, [active, theme]);

  return (
    <div ref={wrapRef} className={`voicey-confetti ${className}`.trim()} aria-hidden="true">
      <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
    </div>
  );
};
