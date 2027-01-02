import { useEffect, useState } from 'react';

/** True while the pinned film stage fills the viewport, including behind the sticky header. */
export function isHeroFilmCovering(): boolean {
  if (typeof document === 'undefined') return false;
  const hero = document.getElementById('top');
  if (!hero) return false;
  const filmMode = hero.dataset.heroMode === 'film' || hero.offsetHeight > window.innerHeight * 1.5;
  if (!filmMode) return false;
  return hero.getBoundingClientRect().bottom > window.innerHeight * 0.98;
}

export function useHeroFilmCovering(): boolean {
  const [covered, setCovered] = useState(true);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      setCovered(isHeroFilmCovering());
    };
    const schedule = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(update);
    };

    update();
    const settleTimer = window.setTimeout(update, 350);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      window.clearTimeout(settleTimer);
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return covered;
}
