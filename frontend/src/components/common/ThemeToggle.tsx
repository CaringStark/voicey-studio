import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useThemeStore } from '../../stores/useThemeStore';

interface ThemeToggleProps {
  compact?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ compact = false }) => {
  const { theme, toggleTheme } = useThemeStore();
  const isObsidian = theme === 'obsidian';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isObsidian ? 'Switch to Apple Frost light theme' : 'Switch to Obsidian dark theme'}
      title={isObsidian ? 'Obsidian Dark (click for Apple Frost)' : 'Apple Frost Light (click for Obsidian)'}
      className="voicey-glass-pill rounded-full px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-(--color-text-secondary) hover:text-(--color-text) transition-colors cursor-pointer shrink-0"
    >
      {isObsidian ? (
        <Moon className="w-3.5 h-3.5 text-(--color-system-blue)" />
      ) : (
        <Sun className="w-3.5 h-3.5 text-(--color-system-blue)" />
      )}
      {!compact && <span>{isObsidian ? 'Obsidian' : 'Frost'}</span>}
    </button>
  );
};
