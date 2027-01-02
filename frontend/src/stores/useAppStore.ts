import { create } from 'zustand';
import type {
  GenerationHistoryItem,
  HealthStatus,
  NavTab,
  SynthesisRequest,
  SynthesisResult,
  VoiceProfile,
} from '../types';
import { apiService } from '../services/api';
import {
  ALL_PRESET_SPEAKERS,
  CUSTOM_PRESET_SPEAKERS,
  DEFAULT_NARRATOR_AUDIO,
  DEFAULT_NARRATOR_DURATION_SEC,
  DEFAULT_NARRATOR_ID,
  DEFAULT_NARRATOR_NAME,
  DEFAULT_TTS_ENGINE,
  getEngineSpec,
  type PresetSpeakerOption,
  type SynthesisJob,
  type TtsEngineId,
  type TtsMode,
} from '../../../shared';
import {
  IS_DESKTOP_TARGET,
  IS_DEV_MODE,
  IS_TAURI,
  type WorkspaceMode,
  isLocalEngineActive,
} from '../config/runtime';
import { useAuthStore } from './useAuthStore';

export { IS_DEV_MODE, IS_DESKTOP_TARGET };

const DEFAULT_DESKTOP_VOICES: VoiceProfile[] = [
  {
    id: DEFAULT_NARRATOR_ID,
    name: DEFAULT_NARRATOR_NAME,
    language: 'English',
    reference_file_path: DEFAULT_NARRATOR_AUDIO,
    duration_seconds: DEFAULT_NARRATOR_DURATION_SEC,
    sample_rate: 24000,
    consent_acknowledged: true,
    is_preset: true,
  },
];

async function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T | null> {
  if (!IS_TAURI || !IS_DESKTOP_TARGET) return null;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<T>(cmd, args);
  } catch (err) {
    console.warn(`Tauri IPC '${cmd}' error:`, err);
    return null;
  }
}

function currentProfileId(): string {
  return useAuthStore.getState().user?.id || 'local';
}

function mapJobToHistoryItem(job: SynthesisJob): GenerationHistoryItem {
  const engine: TtsEngineId = job.engine || DEFAULT_TTS_ENGINE;
  return {
    id: job.id,
    input_text: job.text_preview || '',
    voice_name: job.voice_name,
    model_name: getEngineSpec(engine).name,
    provider: 'Voicey Cloud',
    audio_url: job.audio_url || '',
    audio_duration: job.audio_duration_sec ?? Math.max(1, job.char_count / 12),
    generation_time: 0,
    rtf: 0,
    vram_used: 0,
    engine,
    credits_charged: job.credits_charged ?? job.char_count,
    mode: job.mode,
    language: job.language,
    created_at: job.created_at,
  };
}

export type SettingsSection = 'general' | 'billing';

interface AppState {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  settingsSection: SettingsSection;
  setSettingsSection: (section: SettingsSection) => void;
  openBillingTransactions: () => void;

  health: HealthStatus | null;
  fetchHealth: () => Promise<void>;

  synthesisMode: TtsMode;
  setSynthesisMode: (mode: TtsMode) => void;
  presetSpeakers: readonly PresetSpeakerOption[];
  allPresetSpeakers: readonly PresetSpeakerOption[];
  selectedPresetSpeaker: string;
  setSelectedPresetSpeaker: (speakerId: string) => void;

  voices: VoiceProfile[];
  selectedVoiceId: string;
  setSelectedVoiceId: (id: string) => void;
  addVoice: (voice: VoiceProfile) => Promise<void>;
  deleteVoice: (id: string) => Promise<void>;

  isGenerating: boolean;
  generationStatusLabel: string | null;
  currentResult: SynthesisResult | null;
  lastError: string | null;
  clearError: () => void;

  history: GenerationHistoryItem[];
  setHistory: (items: GenerationHistoryItem[]) => void;
  prependHistoryItem: (job: SynthesisJob) => void;
  deleteHistoryItem: (jobId: string) => Promise<void>;
  clearCloudHistory: () => Promise<string>;
  clearLocalHistory: () => Promise<void>;
  resetWorkspaceForMode: (mode: WorkspaceMode) => void;
  initAppData: () => Promise<void>;

  synthesizeText: (req: {
    text: string;
    mode?: TtsMode;
    speaker?: string;
    voiceDescription?: string;
    styleInstruction?: string;
    speed: number;
    temperature: number;
    seed: number | null;
    language: string;
  }) => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  activeTab: 'generate',
  setActiveTab: (tab) => set({ activeTab: tab }),
  settingsSection: 'general',
  setSettingsSection: (section) => set({ settingsSection: section }),
  openBillingTransactions: () => set({ activeTab: 'settings', settingsSection: 'billing' }),

  health: null,
  fetchHealth: async () => {
    const localMode = isLocalEngineActive();
    try {
      const health = await apiService.getHealth();
      set({ health, lastError: null });
    } catch {
      set({
        health: {
          status: 'error',
          device: localMode ? 'Daemon Offline' : 'Cloud Offline',
          model_loaded: false,
          active_model: 'None',
          vram: { allocated_gb: 0, reserved_gb: 0, max_allocated_gb: 0 },
          cpu_percent: 0,
          ram_used_gb: 0,
          ram_total_gb: 0,
        },
      });
    }
  },

  synthesisMode: isLocalEngineActive() ? 'voice_clone' : 'custom_voice',
  setSynthesisMode: (mode) => set({ synthesisMode: mode }),
  presetSpeakers: CUSTOM_PRESET_SPEAKERS,
  allPresetSpeakers: ALL_PRESET_SPEAKERS,
  selectedPresetSpeaker: CUSTOM_PRESET_SPEAKERS[0]?.id || 'Serena',
  setSelectedPresetSpeaker: (speakerId) => set({ selectedPresetSpeaker: speakerId }),

  voices: isLocalEngineActive() ? DEFAULT_DESKTOP_VOICES : [],
  selectedVoiceId: isLocalEngineActive() ? DEFAULT_NARRATOR_ID : '',
  setSelectedVoiceId: (id) => set({ selectedVoiceId: id }),

  resetWorkspaceForMode: (mode) => {
    const isLocal = IS_DESKTOP_TARGET && mode === 'local';
    set({
      health: null,
      activeTab: 'generate',
      settingsSection: 'general',
      synthesisMode: isLocal ? 'voice_clone' : 'custom_voice',
      voices: isLocal ? DEFAULT_DESKTOP_VOICES : [],
      selectedVoiceId: isLocal ? DEFAULT_NARRATOR_ID : '',
      history: [],
      currentResult: null,
      lastError: null,
      isGenerating: false,
      generationStatusLabel: null,
    });
  },

  initAppData: async () => {
    if (!isLocalEngineActive()) {
      const { user } = useAuthStore.getState();
      if (!user) return;

      try {
        const [{ voices, presets }, historyJobs] = await Promise.all([
          apiService.getCloudVoices(),
          apiService.getCloudHistory(),
        ]);

        const completedHistory = historyJobs
          .filter((j) => j.status === 'completed' && j.audio_url)
          .map(mapJobToHistoryItem);

        set((state) => ({
          voices,
          presetSpeakers: presets.length > 0 ? presets : CUSTOM_PRESET_SPEAKERS,
          selectedVoiceId:
            voices.find((v) => v.id === state.selectedVoiceId)?.id || voices[0]?.id || '',
          history: completedHistory,
        }));
      } catch (err) {
        console.warn('Could not load cloud studio data:', err);
      }
      return;
    }

    // Desktop: read local SQLite first, fallback to local ML server
    const dbVoices = await tauriInvoke<VoiceProfile[]>('db_get_voices', { profileId: currentProfileId() });
    if (dbVoices && dbVoices.length > 0) {
      set({ voices: dbVoices, selectedVoiceId: dbVoices[0]!.id });
    } else {
      try {
        const serverVoices = await apiService.getVoices();
        if (serverVoices && serverVoices.length > 0) {
          set({ voices: serverVoices, selectedVoiceId: serverVoices[0]!.id });
        }
      } catch (err) {
        console.warn('Could not load voices:', err);
      }
    }

    const dbHistory = await tauriInvoke<GenerationHistoryItem[]>('db_get_history', { profileId: currentProfileId() });
    if (dbHistory && dbHistory.length > 0) {
      set({ history: dbHistory });
    }
  },

  addVoice: async (voice) => {
    const localMode = isLocalEngineActive();
    set((state) => ({
      voices: [voice, ...state.voices],
      selectedVoiceId: voice.id,
      ...(localMode ? {} : { synthesisMode: 'voice_clone' as TtsMode }),
    }));
    if (localMode) {
      await tauriInvoke('db_save_voice', { voice, profileId: currentProfileId() });
    }
  },

  deleteVoice: async (id) => {
    const localMode = isLocalEngineActive();
    set((state) => {
      const remaining = state.voices.filter((v) => v.id !== id);
      return {
        voices: remaining,
        selectedVoiceId: state.selectedVoiceId === id ? remaining[0]?.id || '' : state.selectedVoiceId,
      };
    });
    if (localMode) {
      await tauriInvoke('db_delete_voice', { id, profileId: currentProfileId() });
    }
    await apiService.deleteVoice(id);
  },

  isGenerating: false,
  generationStatusLabel: null,
  currentResult: null,
  lastError: null,
  clearError: () => set({ lastError: null }),

  history: [],
  setHistory: (items) => set({ history: items }),
  prependHistoryItem: (job) => {
    const item = mapJobToHistoryItem(job);
    set((state) => ({
      history: [item, ...state.history.filter((h) => h.id !== item.id)],
    }));
  },

  deleteHistoryItem: async (jobId) => {
    set((state) => ({
      history: state.history.filter((h) => h.id !== jobId),
      currentResult: state.currentResult?.generation_id === jobId ? null : state.currentResult,
    }));
    if (isLocalEngineActive()) {
      // Persist the delete in local SQLite; otherwise the row reappears on the next read.
      await tauriInvoke('db_delete_history', { id: jobId, profileId: currentProfileId() });
      // Best-effort: also drop the WAV so storage stats stay truthful after a delete.
      await apiService.deleteLocalGenerationFile(jobId).catch(() => {});
    } else {
      await apiService.deleteCloudHistoryItem(jobId);
    }
  },

  clearCloudHistory: async () => {
    const res = await apiService.clearGenerations();
    set({ history: [], currentResult: null });
    return res.message;
  },

  clearLocalHistory: async () => {
    await tauriInvoke('db_clear_history', { profileId: currentProfileId() });
    set({ history: [], currentResult: null });
  },

  synthesizeText: async (params) => {
    const { voices, selectedVoiceId, history, synthesisMode, selectedPresetSpeaker } = get();
    const localMode = isLocalEngineActive();
    const activeMode: TtsMode = localMode ? 'voice_clone' : (params.mode || synthesisMode);

    set({
      isGenerating: true,
      generationStatusLabel: localMode ? 'Generating speech…' : 'Reserving credits & queueing…',
      lastError: null,
    });

    try {
      if (localMode) {
        const activeVoice = voices.find((v) => v.id === selectedVoiceId) || voices[0];
        if (!activeVoice) {
          throw new Error('Select or add a voice profile before generating speech.');
        }

        const req: SynthesisRequest = {
          text: params.text,
          language: params.language,
          voice_id: activeVoice.id,
          reference_audio_path: activeVoice.reference_file_path,
          reference_text: activeVoice.reference_text,
          speed: params.speed,
          temperature: params.temperature,
          seed: params.seed,
        };

        const result = await apiService.synthesize(req);
        result.input_text = params.text;
        result.voice_name = activeVoice.name;
        result.created_at = new Date().toISOString();

        const newHistoryItem: GenerationHistoryItem = {
          id: result.generation_id,
          input_text: params.text,
          voice_name: activeVoice.name,
          model_name: get().health?.active_model || 'Qwen3-TTS 0.6B',
          provider: 'Local GPU (CUDA)',
          audio_url: result.audio_url,
          audio_duration: result.metrics.audio_duration_sec,
          generation_time: result.metrics.generation_time_sec,
          rtf: result.metrics.rtf,
          vram_used: result.metrics.vram_allocated_gb,
          mode: 'voice_clone',
          language: params.language,
          created_at: result.created_at,
        };

        set({
          currentResult: result,
          isGenerating: false,
          generationStatusLabel: null,
          history: [newHistoryItem, ...history],
        });

        await tauriInvoke('db_save_history', { item: newHistoryItem, profileId: currentProfileId() });
        void get().fetchHealth();
        return;
      }

      // ── Cloud SaaS Async Replicate Job Flow ─────────────────────────────────
      let job = await apiService.createSynthesisJob(
        {
          text: params.text,
          mode: activeMode,
          language: params.language,
          voice_id: activeMode === 'voice_clone' ? selectedVoiceId : undefined,
          speaker: activeMode === 'custom_voice' ? (params.speaker || selectedPresetSpeaker) : undefined,
          voice_description: activeMode === 'voice_design' ? params.voiceDescription : undefined,
          style_instruction: params.styleInstruction,
        },
        `tts-${crypto.randomUUID()}`
      );

      if (typeof job.character_balance === 'number') {
        useAuthStore.setState((s) => ({
          user: s.user ? { ...s.user, character_balance: job.character_balance! } : null,
        }));
      }

      let attempts = 0;
      const maxAttempts = 60;
      while ((job.status === 'queued' || job.status === 'processing') && attempts < maxAttempts) {
        set({
          generationStatusLabel:
            job.status === 'processing'
              ? 'Generating speech…'
              : 'Queued…',
        });
        await new Promise((resolve) => window.setTimeout(resolve, 1500));
        job = await apiService.getSynthesisJob(job.id);
        attempts += 1;
      }

      if (job.status === 'failed') {
        void useAuthStore.getState().refreshUser();
        throw new Error(job.error_message || 'Cloud synthesis failed. Your credits have been refunded.');
      }

      if (job.status !== 'completed' || !job.audio_url) {
        throw new Error('Synthesis timed out while waiting for cloud GPU. Check History shortly.');
      }

      const historyItem = mapJobToHistoryItem(job);
      const synthesisResult: SynthesisResult = {
        generation_id: job.id,
        status: 'completed',
        audio_url: job.audio_url,
        audio_file_path: job.audio_url,
        sample_rate: 24000,
        metrics: {
          generation_time_sec: 0,
          audio_duration_sec: historyItem.audio_duration,
          rtf: 0,
          text_char_count: job.char_count,
          vram_allocated_gb: 0,
        },
        input_text: params.text,
        voice_name: job.voice_name,
        created_at: job.created_at,
      };

      set({
        currentResult: synthesisResult,
        isGenerating: false,
        generationStatusLabel: null,
        history: [historyItem, ...history.filter((h) => h.id !== historyItem.id)],
      });

      void useAuthStore.getState().refreshUser();
    } catch (err: unknown) {
      void useAuthStore.getState().refreshUser();
      const message = err instanceof Error ? err.message : 'Failed to synthesize speech.';
      set({ isGenerating: false, generationStatusLabel: null, lastError: message });
    }
  },
}));
