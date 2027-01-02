import { create } from 'zustand';
import {
  IS_DESKTOP_TARGET,
  IS_TAURI,
  type WorkspaceMode,
  getActiveApiBaseUrlForMode,
  getStoredCloudApiUrl,
  getStoredLocalApiUrl,
  getStoredWorkspaceMode,
  hasExplicitWorkspaceMode,
  setStoredCloudApiUrl,
  setStoredLocalApiUrl,
  setStoredWorkspaceMode,
} from '../config/runtime';
import { setApiBaseUrl } from '../services/api';

export interface LocalEngineStatus {
  daemon_alive: boolean;
  local_runtime_found: boolean;
  server_dir: string | null;
}

interface RuntimeState {
  workspaceMode: WorkspaceMode;
  cloudApiUrl: string;
  localApiUrl: string;
  localEngineStatus: LocalEngineStatus | null;
  isCheckingLocalEngine: boolean;
  isStartingLocalEngine: boolean;

  setWorkspaceMode: (mode: WorkspaceMode) => void;
  setCloudApiUrl: (url: string) => string;
  setLocalApiUrl: (url: string) => string;
  probeLocalEngine: (customDir?: string) => Promise<LocalEngineStatus | null>;
  startLocalEngine: (customDir?: string) => Promise<LocalEngineStatus>;
}

const initialMode = getStoredWorkspaceMode();
if (IS_DESKTOP_TARGET) {
  setApiBaseUrl(getActiveApiBaseUrlForMode(initialMode));
}

export const useRuntimeStore = create<RuntimeState>((set, get) => ({
  workspaceMode: initialMode,
  cloudApiUrl: getStoredCloudApiUrl(),
  localApiUrl: getStoredLocalApiUrl(),
  localEngineStatus: null,
  isCheckingLocalEngine: false,
  isStartingLocalEngine: false,

  setWorkspaceMode: (mode) => {
    const targetMode: WorkspaceMode = IS_DESKTOP_TARGET ? mode : 'cloud';
    setStoredWorkspaceMode(targetMode);
    setApiBaseUrl(getActiveApiBaseUrlForMode(targetMode));
    set({ workspaceMode: targetMode });
  },

  setCloudApiUrl: (url) => {
    const clean = setStoredCloudApiUrl(url);
    if (!IS_DESKTOP_TARGET || get().workspaceMode === 'cloud') {
      setApiBaseUrl(clean);
    }
    set({ cloudApiUrl: clean });
    return clean;
  },

  setLocalApiUrl: (url) => {
    const clean = setStoredLocalApiUrl(url);
    if (IS_DESKTOP_TARGET && get().workspaceMode === 'local') {
      setApiBaseUrl(clean);
    }
    set({ localApiUrl: clean });
    return clean;
  },

  probeLocalEngine: async (customDir) => {
    if (!IS_DESKTOP_TARGET || !IS_TAURI) return null;
    set({ isCheckingLocalEngine: true });
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const status = await invoke<LocalEngineStatus>('get_local_engine_status', {
        customDir: customDir ?? null,
      });
      set({ localEngineStatus: status, isCheckingLocalEngine: false });

      // On first launch with an active local CUDA server and no saved choice, pick local automatically.
      if (!hasExplicitWorkspaceMode() && status.daemon_alive) {
        setApiBaseUrl(getActiveApiBaseUrlForMode('local'));
        set({ workspaceMode: 'local' });
        setStoredWorkspaceMode('local');
      }

      return status;
    } catch {
      set({ isCheckingLocalEngine: false });
      return null;
    }
  },

  startLocalEngine: async (customDir) => {
    if (!IS_DESKTOP_TARGET || !IS_TAURI) {
      throw new Error('Local Python engine launching requires the desktop application.');
    }
    set({ isStartingLocalEngine: true });
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const status = await invoke<LocalEngineStatus>('start_local_engine', {
        customDir: customDir ?? null,
      });
      set({ localEngineStatus: status, isStartingLocalEngine: false });
      return status;
    } catch (err) {
      set({ isStartingLocalEngine: false });
      throw err instanceof Error
        ? err
        : new Error('Unable to start local Python GPU server.');
    }
  },
}));

export function useIsLocalEngine(): boolean {
  return useRuntimeStore((s) => IS_DESKTOP_TARGET && s.workspaceMode === 'local');
}
