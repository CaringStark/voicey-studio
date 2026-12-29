import React, { useEffect, useState } from 'react';
import { useThemeStore } from '../../stores/useThemeStore';
import { ConfettiCanvas } from './ConfettiCanvas';
import { OrbitField } from './OrbitField';

function isHeroFilmCovering(): boolean {
  const hero = document.getElementById('top');
  if (!hero) return false;
  const filmMode = hero.offsetHeight > window.innerHeight * 1.5;
  if (!filmMode) return false;
  return hero.getBoundingClientRect().bottom > window.innerHeight * 0.98;
}

export const LandingBackdrop: React.FC = () => {
  const theme = useThemeStore((s) => s.theme);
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
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`voicey-backdrop ${covered ? 'voicey-backdrop-covered' : ''}`}
    >
      <div className="voicey-backdrop-horizon" />
      <div className="voicey-backdrop-ridge" />
      <OrbitField variant="hero" className="voicey-backdrop-orbit-layer" />
      <ConfettiCanvas theme={theme} active={!covered} className="voicey-backdrop-confetti" />
      <div className="voicey-backdrop-scrim" />
    </div>
  );
};
