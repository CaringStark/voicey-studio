import { create } from 'zustand';
import {
  getEngineSpec,
  getPresetSpeakersByEngine,
  type AutoEmotionIntensity,
  type CasualiseTone,
  type TtsEngineId,
} from '../../../shared';
import { apiService } from '../services/api';
import { stitchAudioUrlsToWav, type StitchedSegmentOffset } from '../utils/audioUtils';
import { useAppStore } from './useAppStore';
import { useAuthStore } from './useAuthStore';

const STORAGE_KEY = 'voicey_workspace_blocks_v1';
const LEGACY_DRAFT_KEY = 'voicey_draft_text';
const FAVORITES_KEY = 'voicey_favorite_voices_v1';

function loadFavoriteKeys(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function persistFavoriteKeys(keys: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(keys));
  } catch {
    // Storage quota errors should never block favoriting.
  }
}

export type BlockGenerationStatus = 'idle' | 'queued' | 'processing' | 'completed' | 'error';

export interface DialogueBlock {
  id: string;
  speakerLabel: string;
  text: string;
  previousText: string | null;
  previousActionLabel: string | null;
  voiceMode: 'custom_voice' | 'voice_clone';
  engine: TtsEngineId;
  speakerId: string;
  voiceName: string;
  language: string;
  styleInstruction: string;
  emotion: string;
  exaggeration: number;
  pitch: string | number;
  speed: number;
  temperature: number;
  secondSpeaker: string;
  status: BlockGenerationStatus;
  error: string | null;
  jobId: string | null;
  audioUrl: string | null;
  audioDurationSec: number | null;
  generatedVoiceName: string | null;
  /** Signature of inputs used for the last completed render so unchanged blocks avoid re-billing. */
  generatedSignature: string | null;
}

export interface StitchedMasterState {
  objectUrl: string;
  blob: Blob;
  totalDurationSec: number;
  offsets: StitchedSegmentOffset[];
  key: string;
}

export interface VoiceSelectionPayload {
  voiceMode: 'custom_voice' | 'voice_clone';
  engine: TtsEngineId;
  speakerId: string;
  voiceName: string;
  defaultLanguage?: string;
}

export interface BlockTemplateSeed {
  speakerLabel: string;
  text: string;
  engine: TtsEngineId;
  speakerId: string;
  voiceName: string;
  language?: string;
  styleInstruction?: string;
  emotion?: string;
  exaggeration?: number;
  pitch?: string | number;
  speed?: number;
  temperature?: number;
  secondSpeaker?: string;
}

function makeBlockId(): string {
  return `blk_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`;
}

export function computeBlockSignature(block: DialogueBlock): string {
  return [
    block.text.trim(),
    block.engine,
    block.voiceMode,
    block.speakerId,
    block.language,
    block.styleInstruction.trim(),
    block.emotion,
    block.exaggeration,
    String(block.pitch),
    block.speed,
    block.temperature,
    block.secondSpeaker,
  ].join('|');
}

export function isBlockDirty(block: DialogueBlock): boolean {
  if (!block.text.trim()) return false;
  if (!block.audioUrl || !block.generatedSignature) return true;
  return block.generatedSignature !== computeBlockSignature(block);
}

function defaultPitchForEngine(engine: TtsEngineId): string | number {
  const mode = getEngineSpec(engine).capabilities.pitch;
  if (mode === 'enum') return 'medium';
  return 0;
}

function defaultPresetForEngine(engine: TtsEngineId) {
  const list = getPresetSpeakersByEngine(engine);
  return list[0] ?? getPresetSpeakersByEngine('qwen3_tts')[0]!;
}

export function createBlock(overrides: Partial<DialogueBlock> = {}): DialogueBlock {
  const engine: TtsEngineId = overrides.engine ?? 'gemini_38_flash';
  const defaultPreset = defaultPresetForEngine(engine);
  const spec = getEngineSpec(engine);

  return {
    id: overrides.id ?? makeBlockId(),
    speakerLabel: overrides.speakerLabel ?? 'Speaker 1',
    text: overrides.text ?? '',
    previousText: overrides.previousText ?? null,
    previousActionLabel: overrides.previousActionLabel ?? null,
    voiceMode: overrides.voiceMode ?? 'custom_voice',
    engine,
    speakerId: overrides.speakerId ?? defaultPreset.id,
    voiceName: overrides.voiceName ?? defaultPreset.name,
    language: spec.englishOnly ? 'English' : (overrides.language ?? 'English'),
    styleInstruction: overrides.styleInstruction ?? '',
    emotion: overrides.emotion ?? 'auto',
    exaggeration: overrides.exaggeration ?? 0.5,
    pitch: overrides.pitch ?? defaultPitchForEngine(engine),
    speed: overrides.speed ?? 1.0,
    temperature: overrides.temperature ?? (engine === 'chatterbox_pro' ? 0.8 : 0.7),
    secondSpeaker: overrides.secondSpeaker ?? '',
    status: 'idle',
    error: null,
    jobId: null,
    audioUrl: null,
    audioDurationSec: null,
    generatedVoiceName: null,
    generatedSignature: null,
  };
}

function loadInitialBlocks(): DialogueBlock[] {
  if (typeof window === 'undefined') return [createBlock()];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item) => createBlock(item as Partial<DialogueBlock>));
      }
    }

    const legacy = window.localStorage.getItem(LEGACY_DRAFT_KEY);
    if (legacy && legacy.trim()) {
      return [createBlock({ text: legacy })];
    }
  } catch {
    // Ignore malformed localStorage snapshots and start fresh.
  }

  return [createBlock()];
}

function persistBlocks(blocks: DialogueBlock[]): void {
  if (typeof window === 'undefined') return;
  try {
    const serializable = blocks.map((b) => ({
      id: b.id,
      speakerLabel: b.speakerLabel,
      text: b.text,
      voiceMode: b.voiceMode,
      engine: b.engine,
      speakerId: b.speakerId,
      voiceName: b.voiceName,
      language: b.language,
      styleInstruction: b.styleInstruction,
      emotion: b.emotion,
      exaggeration: b.exaggeration,
      pitch: b.pitch,
      speed: b.speed,
      temperature: b.temperature,
      secondSpeaker: b.secondSpeaker,
    }));
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
  } catch {
    // Storage quota errors should never block editing.
  }
}

function revokeMaster(master: StitchedMasterState | null): void {
  if (master?.objectUrl) {
    URL.revokeObjectURL(master.objectUrl);
  }
}

function pickComplementaryPreset(existingSpeakerIds: Set<string>) {
  const gemini = getPresetSpeakersByEngine('gemini_38_flash');
  return gemini.find((p) => !existingSpeakerIds.has(p.id)) ?? gemini[0]!;
}

interface WorkspaceState {
  studioTab: 'workspace' | 'voice_design';
  setStudioTab: (tab: 'workspace' | 'voice_design') => void;

  blocks: DialogueBlock[];
  selectedBlockId: string;
  selectBlock: (id: string) => void;

  applyVoiceToMatchingSpeakers: boolean;
  setApplyVoiceToMatchingSpeakers: (value: boolean) => void;

  favoriteVoiceKeys: string[];
  toggleFavoriteVoice: (key: string) => void;

  isBatchGenerating: boolean;
  isStitching: boolean;
  toolBusyByBlock: Record<string, 'casualise' | 'emotion' | undefined>;
  workspaceError: string | null;
  clearWorkspaceError: () => void;

  stitchedMaster: StitchedMasterState | null;

  addBlock: (afterBlockId?: string) => string;
  removeBlock: (id: string) => void;
  moveBlock: (fromIndex: number, toIndex: number) => void;
  updateBlock: (id: string, patch: Partial<DialogueBlock>) => void;
  assignVoiceToBlock: (id: string, selection: VoiceSelectionPayload) => void;
  switchBlockEngine: (id: string, nextEngine: TtsEngineId) => void;
  setClonedVoiceDeliveryMode: (id: string, mode: 'natural' | 'expressive') => void;

  runCasualise: (id: string, tone?: CasualiseTone) => Promise<void>;
  runAutoEmotion: (id: string, intensity?: AutoEmotionIntensity) => Promise<void>;
  undoBlockRewrite: (id: string) => void;
  dismissUndoBanner: (id: string) => void;

  loadBlocksFromSeeds: (seeds: BlockTemplateSeed[]) => void;
  clearWorkspace: () => void;

  rebuildStitchedMaster: () => Promise<void>;
  generateBlock: (id: string) => Promise<boolean>;
  generateAllDirtyBlocks: () => Promise<{ generated: number; failed: number }>;
}

const initialBlocks = loadInitialBlocks();

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  studioTab: 'workspace',
  setStudioTab: (tab) => set({ studioTab: tab }),

  blocks: initialBlocks,
  selectedBlockId: initialBlocks[0]!.id,
  selectBlock: (id) => set({ selectedBlockId: id }),

  applyVoiceToMatchingSpeakers: true,
  setApplyVoiceToMatchingSpeakers: (value) => set({ applyVoiceToMatchingSpeakers: value }),

  favoriteVoiceKeys: loadFavoriteKeys(),
  toggleFavoriteVoice: (key) => {
    set((state) => {
      const exists = state.favoriteVoiceKeys.includes(key);
      const next = exists
        ? state.favoriteVoiceKeys.filter((k) => k !== key)
        : [key, ...state.favoriteVoiceKeys];
      persistFavoriteKeys(next);
      return { favoriteVoiceKeys: next };
    });
  },

  isBatchGenerating: false,
  isStitching: false,
  toolBusyByBlock: {},
  workspaceError: null,
  clearWorkspaceError: () => set({ workspaceError: null }),

  stitchedMaster: null,

  addBlock: (afterBlockId) => {
    const { blocks } = get();
    const usedIds = new Set(blocks.map((b) => b.speakerId));
    const nextPreset = pickComplementaryPreset(usedIds);
    const nextLabel = `Speaker ${blocks.length + 1}`;
    const created = createBlock({
      speakerLabel: nextLabel,
      engine: nextPreset.engine,
      voiceMode: 'custom_voice',
      speakerId: nextPreset.id,
      voiceName: nextPreset.name,
      language: nextPreset.defaultLanguage || 'English',
    });

    const insertIdx = afterBlockId
      ? Math.max(0, blocks.findIndex((b) => b.id === afterBlockId) + 1)
      : blocks.length;
    const next = [...blocks.slice(0, insertIdx), created, ...blocks.slice(insertIdx)];
    persistBlocks(next);
    set({ blocks: next, selectedBlockId: created.id });
    return created.id;
  },

  removeBlock: (id) => {
    const { blocks, selectedBlockId } = get();
    if (blocks.length <= 1) return;
    const next = blocks.filter((b) => b.id !== id);
    persistBlocks(next);
    const nextSelected =
      selectedBlockId === id ? (next[0]?.id ?? '') : selectedBlockId;
    set({ blocks: next, selectedBlockId: nextSelected });
    void get().rebuildStitchedMaster();
  },

  moveBlock: (fromIndex, toIndex) => {
    const { blocks } = get();
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= blocks.length ||
      toIndex >= blocks.length
    ) {
      return;
    }
    const next = [...blocks];
    const [moved] = next.splice(fromIndex, 1);
    if (!moved) return;
    next.splice(toIndex, 0, moved);
    persistBlocks(next);
    set({ blocks: next });
    void get().rebuildStitchedMaster();
  },

  updateBlock: (id, patch) => {
    set((state) => {
      const next = state.blocks.map((b) => {
        if (b.id !== id) return b;
        const merged: DialogueBlock = { ...b, ...patch };
        if (patch.text !== undefined || patch.language !== undefined) {
          merged.error = null;
        }
        return merged;
      });
      persistBlocks(next);
      return { blocks: next };
    });
  },

  assignVoiceToBlock: (id, selection) => {
    const { blocks, applyVoiceToMatchingSpeakers } = get();
    const source = blocks.find((b) => b.id === id);
    if (!source) return;

    const spec = getEngineSpec(selection.engine);
    const pitchReset = defaultPitchForEngine(selection.engine);

    const next = blocks.map((b) => {
      const isMatch =
        b.id === id ||
        (applyVoiceToMatchingSpeakers &&
          b.speakerLabel.trim().toLowerCase() === source.speakerLabel.trim().toLowerCase());
      if (!isMatch) return b;

      return {
        ...b,
        voiceMode: selection.voiceMode,
        engine: selection.engine,
        speakerId: selection.speakerId,
        voiceName: selection.voiceName,
        language: spec.englishOnly
          ? 'English'
          : (selection.defaultLanguage || b.language || 'English'),
        pitch:
          spec.capabilities.pitch === 'enum' && typeof b.pitch !== 'string'
            ? pitchReset
            : spec.capabilities.pitch === 'semitones' && typeof b.pitch !== 'number'
              ? pitchReset
              : b.pitch,
        secondSpeaker: selection.engine === 'gemini_38_flash' ? b.secondSpeaker : '',
        error: null,
      };
    });

    persistBlocks(next);
    set({ blocks: next });
  },

  switchBlockEngine: (id, nextEngine) => {
    const { blocks } = get();
    const block = blocks.find((b) => b.id === id);
    if (!block || block.engine === nextEngine) return;

    const nextSpec = getEngineSpec(nextEngine);
    if (block.voiceMode === 'voice_clone' && nextSpec.capabilities.voiceClone) {
      get().assignVoiceToBlock(id, {
        voiceMode: 'voice_clone',
        engine: nextEngine,
        speakerId: block.speakerId,
        voiceName: block.voiceName,
        defaultLanguage: nextSpec.englishOnly ? 'English' : block.language,
      });
      return;
    }

    const fallbackPreset = defaultPresetForEngine(nextEngine);
    get().assignVoiceToBlock(id, {
      voiceMode: 'custom_voice',
      engine: nextEngine,
      speakerId: fallbackPreset.id,
      voiceName: fallbackPreset.name,
      defaultLanguage: nextSpec.englishOnly ? 'English' : fallbackPreset.defaultLanguage,
    });
  },

  setClonedVoiceDeliveryMode: (id, mode) => {
    const nextEngine: TtsEngineId = mode === 'expressive' ? 'chatterbox_turbo' : 'qwen3_tts';
    get().switchBlockEngine(id, nextEngine);
  },

  runCasualise: async (id, tone = 'conversational') => {
    const block = get().blocks.find((b) => b.id === id);
    if (!block || !block.text.trim()) return;

    set((state) => ({
      toolBusyByBlock: { ...state.toolBusyByBlock, [id]: 'casualise' },
      workspaceError: null,
    }));

    try {
      const res = await apiService.casualiseScript({
        text: block.text,
        tone,
        language: block.language,
      });
      get().updateBlock(id, {
        previousText: block.text,
        previousActionLabel: 'Casualised',
        text: res.casualised_text,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not casualise this block.';
      set({ workspaceError: msg });
      throw err;
    } finally {
      set((state) => ({
        toolBusyByBlock: { ...state.toolBusyByBlock, [id]: undefined },
      }));
    }
  },

  runAutoEmotion: async (id, intensity = 'balanced') => {
    const block = get().blocks.find((b) => b.id === id);
    if (!block || !block.text.trim()) return;

    set((state) => ({
      toolBusyByBlock: { ...state.toolBusyByBlock, [id]: 'emotion' },
      workspaceError: null,
    }));

    try {
      const res = await apiService.autoAnnotateEmotions({
        text: block.text,
        engine: block.engine,
        intensity,
      });
      get().updateBlock(id, {
        previousText: block.text,
        previousActionLabel: 'Emotions added',
        text: res.annotated_text,
        ...(res.suggested_style ? { styleInstruction: res.suggested_style } : {}),
        ...(res.suggested_emotion ? { emotion: res.suggested_emotion } : {}),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not annotate emotions.';
      set({ workspaceError: msg });
      throw err;
    } finally {
      set((state) => ({
        toolBusyByBlock: { ...state.toolBusyByBlock, [id]: undefined },
      }));
    }
  },

  undoBlockRewrite: (id) => {
    const block = get().blocks.find((b) => b.id === id);
    if (!block || block.previousText === null) return;
    get().updateBlock(id, {
      text: block.previousText,
      previousText: null,
      previousActionLabel: null,
    });
  },

  dismissUndoBanner: (id) => {
    get().updateBlock(id, { previousText: null, previousActionLabel: null });
  },

  loadBlocksFromSeeds: (seeds) => {
    if (seeds.length === 0) return;
    revokeMaster(get().stitchedMaster);
    const created = seeds.map((seed) => createBlock(seed));
    persistBlocks(created);
    set({
      blocks: created,
      selectedBlockId: created[0]!.id,
      stitchedMaster: null,
      workspaceError: null,
      studioTab: 'workspace',
    });
  },

  clearWorkspace: () => {
    revokeMaster(get().stitchedMaster);
    const fresh = [createBlock()];
    persistBlocks(fresh);
    window.localStorage.removeItem(LEGACY_DRAFT_KEY);
    set({
      blocks: fresh,
      selectedBlockId: fresh[0]!.id,
      stitchedMaster: null,
      workspaceError: null,
    });
  },

  rebuildStitchedMaster: async () => {
    const completed = get().blocks.filter((b) => b.status === 'completed' && b.audioUrl);
    if (completed.length <= 1) {
      const prev = get().stitchedMaster;
      if (prev) {
        revokeMaster(prev);
        set({ stitchedMaster: null });
      }
      return;
    }

    const key = completed.map((b) => `${b.id}:${b.jobId || b.audioUrl}`).join('|');
    if (get().stitchedMaster?.key === key) return;

    set({ isStitching: true });
    try {
      const result = await stitchAudioUrlsToWav(
        completed.map((b) => ({
          blockId: b.id,
          speakerName: `${b.speakerLabel} · ${b.generatedVoiceName || b.voiceName}`,
          audioUrl: b.audioUrl!,
          pauseAfterSec: 0.25,
        }))
      );
      revokeMaster(get().stitchedMaster);
      set({
        stitchedMaster: { ...result, key },
        isStitching: false,
      });
    } catch (err) {
      set({
        isStitching: false,
        workspaceError:
          err instanceof Error
            ? `Clips generated, but stitching failed: ${err.message}`
            : 'Could not stitch multi-speaker audio clips.',
      });
    }
  },

  generateBlock: async (id) => {
    const block = get().blocks.find((b) => b.id === id);
    if (!block || !block.text.trim()) return false;

    const spec = getEngineSpec(block.engine);
    const sig = computeBlockSignature(block);
    const renderVoiceName = block.voiceName;

    set((state) => ({
      workspaceError: null,
      blocks: state.blocks.map((b) =>
        b.id === id ? { ...b, status: 'queued', error: null } : b
      ),
    }));

    try {
      let job = await apiService.createSynthesisJob(
        {
          text: block.text.trim(),
          engine: block.engine,
          mode: block.voiceMode,
          language: spec.englishOnly ? 'English' : block.language,
          voice_id: block.voiceMode === 'voice_clone' ? block.speakerId : undefined,
          speaker: block.voiceMode === 'custom_voice' ? block.speakerId : undefined,
          second_speaker:
            block.engine === 'gemini_38_flash' && block.secondSpeaker
              ? block.secondSpeaker
              : undefined,
          style_instruction:
            spec.capabilities.styleInstruction && block.styleInstruction.trim()
              ? block.styleInstruction.trim()
              : undefined,
          emotion:
            spec.capabilities.emotionEnum.length > 0 ? block.emotion : undefined,
          exaggeration: spec.capabilities.exaggeration ? block.exaggeration : undefined,
          pitch: spec.capabilities.pitch !== 'none' ? block.pitch : undefined,
          speed: spec.capabilities.speed ? block.speed : undefined,
          temperature:
            block.engine === 'chatterbox_turbo' || block.engine === 'chatterbox_pro'
              ? block.temperature
              : undefined,
        },
        `blk-${crypto.randomUUID()}`
      );

      if (typeof job.character_balance === 'number') {
        useAuthStore.setState((s) => ({
          user: s.user ? { ...s.user, character_balance: job.character_balance! } : null,
        }));
      }

      let attempts = 0;
      const maxAttempts = 60;
      while ((job.status === 'queued' || job.status === 'processing') && attempts < maxAttempts) {
        set((state) => ({
          blocks: state.blocks.map((b) =>
            b.id === id
              ? { ...b, status: job.status === 'processing' ? 'processing' : 'queued' }
              : b
          ),
        }));
        await new Promise((resolve) => window.setTimeout(resolve, 1500));
        job = await apiService.getSynthesisJob(job.id);
        attempts += 1;
      }

      if (job.status === 'failed') {
        void useAuthStore.getState().refreshUser();
        throw new Error(job.error_message || 'Synthesis failed. Credits were refunded.');
      }

      if (job.status !== 'completed' || !job.audio_url) {
        throw new Error('Synthesis timed out on cloud GPU. Check History shortly.');
      }

      useAppStore.getState().prependHistoryItem(job);
      void useAuthStore.getState().refreshUser();

      set((state) => ({
        blocks: state.blocks.map((b) =>
          b.id === id
            ? {
                ...b,
                status: 'completed',
                error: null,
                jobId: job.id,
                audioUrl: job.audio_url!,
                audioDurationSec: job.audio_duration_sec ?? Math.max(1, job.char_count / 12),
                generatedVoiceName: renderVoiceName,
                generatedSignature: sig,
              }
            : b
        ),
      }));

      if (!get().isBatchGenerating) {
        await get().rebuildStitchedMaster();
      }
      return true;
    } catch (err) {
      void useAuthStore.getState().refreshUser();
      const message = err instanceof Error ? err.message : 'Failed to generate block.';
      set((state) => ({
        workspaceError: message,
        blocks: state.blocks.map((b) =>
          b.id === id ? { ...b, status: 'error', error: message } : b
        ),
      }));
      return false;
    }
  },

  generateAllDirtyBlocks: async () => {
    const nonEmpty = get().blocks.filter((b) => b.text.trim().length > 0);
    if (nonEmpty.length === 0) return { generated: 0, failed: 0 };

    const dirty = nonEmpty.filter(isBlockDirty);
    const targets = dirty.length > 0 ? dirty : nonEmpty;

    set({ isBatchGenerating: true, workspaceError: null });
    let generated = 0;
    let failed = 0;

    try {
      for (const target of targets) {
        const ok = await get().generateBlock(target.id);
        if (ok) generated += 1;
        else failed += 1;
      }
      await get().rebuildStitchedMaster();
    } finally {
      set({ isBatchGenerating: false });
    }

    return { generated, failed };
  },
}));
