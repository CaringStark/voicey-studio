import type { AppTarget } from '../../../shared';

export type WorkspaceMode = 'cloud' | 'local';

export const IS_TAURI =
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export const APP_TARGET: AppTarget =
  import.meta.env.VITE_APP_TARGET === 'web'
    ? 'web'
    : import.meta.env.VITE_APP_TARGET === 'desktop'
      ? 'desktop'
      : IS_TAURI
        ? 'desktop'
        : 'web';

export const IS_DESKTOP_TARGET = APP_TARGET === 'desktop';
export const IS_WEB_TARGET = APP_TARGET === 'web';

// Production web builds strictly lock VITE_DEV_MODE=false in .env.web
export const IS_DEV_MODE = import.meta.env.VITE_DEV_MODE === 'true';

export const DEFAULT_CLOUD_API_BASE_URL = (
  import.meta.env.VITE_CLOUD_API_URL ||
  (!IS_DESKTOP_TARGET ? import.meta.env.VITE_API_BASE_URL : undefined) ||
  (IS_DESKTOP_TARGET
    ? 'https://api.voicey.example/api/v1'
    : '/api/v1')
).replace(/\/+$/, '');

export const DEFAULT_LOCAL_API_BASE_URL = (
  import.meta.env.VITE_LOCAL_API_URL ||
  (IS_DESKTOP_TARGET ? import.meta.env.VITE_API_BASE_URL : undefined) ||
  'http://127.0.0.1:8000/api/v1'
).replace(/\/+$/, '');

export const DEFAULT_API_BASE_URL = IS_DESKTOP_TARGET
  ? DEFAULT_LOCAL_API_BASE_URL
  : DEFAULT_CLOUD_API_BASE_URL;

export const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';
export const DESKTOP_DOWNLOAD_URL = (import.meta.env.VITE_DESKTOP_DOWNLOAD_URL || '').trim();

const STORAGE_KEYS = {
  workspaceMode: 'voicey_workspace_mode',
  cloudApiUrl: 'voicey_cloud_api_url',
  localApiUrl: 'voicey_local_api_url',
  desktopRefreshToken: 'voicey_desktop_refresh_token',
} as const;

export function hasExplicitWorkspaceMode(): boolean {
  if (!IS_DESKTOP_TARGET || typeof window === 'undefined') return false;
  const saved = window.localStorage.getItem(STORAGE_KEYS.workspaceMode);
  return saved === 'cloud' || saved === 'local';
}

export function getStoredWorkspaceMode(): WorkspaceMode {
  if (!IS_DESKTOP_TARGET) return 'cloud';
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(STORAGE_KEYS.workspaceMode);
    if (saved === 'cloud' || saved === 'local') {
      return saved;
    }
  }
  return 'cloud';
}

export function setStoredWorkspaceMode(mode: WorkspaceMode): void {
  if (!IS_DESKTOP_TARGET || typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEYS.workspaceMode, mode);
}

export function isLocalEngineActive(): boolean {
  return IS_DESKTOP_TARGET && getStoredWorkspaceMode() === 'local';
}

export function getStoredCloudApiUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_CLOUD_API_BASE_URL;
  const saved = window.localStorage.getItem(STORAGE_KEYS.cloudApiUrl)?.trim();
  return saved ? saved.replace(/\/+$/, '') : DEFAULT_CLOUD_API_BASE_URL;
}

export function setStoredCloudApiUrl(url: string): string {
  const clean = url.trim().replace(/\/+$/, '') || DEFAULT_CLOUD_API_BASE_URL;
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEYS.cloudApiUrl, clean);
  }
  return clean;
}

export function getStoredLocalApiUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_LOCAL_API_BASE_URL;
  const saved = window.localStorage.getItem(STORAGE_KEYS.localApiUrl)?.trim();
  return saved ? saved.replace(/\/+$/, '') : DEFAULT_LOCAL_API_BASE_URL;
}

export function setStoredLocalApiUrl(url: string): string {
  const clean = url.trim().replace(/\/+$/, '') || DEFAULT_LOCAL_API_BASE_URL;
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEYS.localApiUrl, clean);
  }
  return clean;
}

export function getActiveApiBaseUrlForMode(mode: WorkspaceMode = getStoredWorkspaceMode()): string {
  if (!IS_DESKTOP_TARGET || mode === 'cloud') {
    return getStoredCloudApiUrl();
  }
  return getStoredLocalApiUrl();
}

export function getStoredDesktopRefreshToken(): string | null {
  if (!IS_DESKTOP_TARGET || typeof window === 'undefined') return null;
  return window.localStorage.getItem(STORAGE_KEYS.desktopRefreshToken) || null;
}

export function setStoredDesktopRefreshToken(token: string | null): void {
  if (!IS_DESKTOP_TARGET || typeof window === 'undefined') return;
  if (!token) {
    window.localStorage.removeItem(STORAGE_KEYS.desktopRefreshToken);
  } else {
    window.localStorage.setItem(STORAGE_KEYS.desktopRefreshToken, token);
  }
}
