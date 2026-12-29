import { create } from 'zustand';
import { IS_DESKTOP_TARGET } from '../config/runtime';

export type VoiceyTheme = 'obsidian' | 'frost';

const THEME_STORAGE_KEY = 'voicey_theme';

function getInitialTheme(): VoiceyTheme {
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'obsidian' || saved === 'frost') {
      return saved;
    }
  }
  return IS_DESKTOP_TARGET ? 'frost' : 'obsidian';
}

export function applyDocumentTheme(theme: VoiceyTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'obsidian');
  root.classList.toggle('light', theme === 'frost');
  root.dataset.theme = theme;
  root.style.colorScheme = theme === 'obsidian' ? 'dark' : 'light';

  const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.content = theme === 'obsidian' ? '#090A0F' : '#F5F5F7';
  }
}

const initialTheme = getInitialTheme();
applyDocumentTheme(initialTheme);

interface ThemeState {
  theme: VoiceyTheme;
  setTheme: (theme: VoiceyTheme) => void;
  toggleTheme: () => void;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: initialTheme,
  setTheme: (theme) => {
    applyDocumentTheme(theme);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
    set({ theme });
  },
  toggleTheme: () => {
    const next: VoiceyTheme = get().theme === 'obsidian' ? 'frost' : 'obsidian';
    get().setTheme(next);
  },
}));
