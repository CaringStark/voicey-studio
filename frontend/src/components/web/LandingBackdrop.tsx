import React from 'react';
import { useThemeStore } from '../../stores/useThemeStore';
import { ConfettiCanvas } from './ConfettiCanvas';
import { OrbitField } from './OrbitField';

export const LandingBackdrop: React.FC<{ covered: boolean }> = ({ covered }) => {
  const theme = useThemeStore((s) => s.theme);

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
