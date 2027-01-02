export type TtsEngineId =
  | 'qwen3_tts'
  | 'gemini_38_flash'
  | 'chatterbox_turbo'
  | 'chatterbox_pro'
  | 'minimax_28_turbo';

export type PublicVoiceTier = 'Standard' | 'Expressive' | 'Pro';

export const DEFAULT_TTS_ENGINE: TtsEngineId = 'qwen3_tts';

/** Maps internal engine ids to creator-facing tier labels so raw model names stay hidden. */
export function getPublicVoiceTier(engineId: TtsEngineId): PublicVoiceTier {
  switch (engineId) {
    case 'qwen3_tts':
      return 'Standard';
    case 'gemini_38_flash':
    case 'chatterbox_turbo':
      return 'Expressive';
    case 'chatterbox_pro':
    case 'minimax_28_turbo':
      return 'Pro';
  }
}

export type InlineTagCategory = 'vocal' | 'pause';

export interface InlineTagOption {
  id: string;
  /** Canonical Voicey bracket tag inserted by the editor and translated per engine server-side. */
  syntax: string;
  label: string;
  category: InlineTagCategory;
}

export const INLINE_TAG_CATALOG: readonly InlineTagOption[] = [
  { id: 'laugh', syntax: '[laugh]', label: 'Laugh', category: 'vocal' },
  { id: 'chuckle', syntax: '[chuckle]', label: 'Chuckle', category: 'vocal' },
  { id: 'sigh', syntax: '[sigh]', label: 'Sigh', category: 'vocal' },
  { id: 'gasp', syntax: '[gasp]', label: 'Gasp', category: 'vocal' },
  { id: 'cough', syntax: '[cough]', label: 'Cough', category: 'vocal' },
  { id: 'clear_throat', syntax: '[clear throat]', label: 'Clear throat', category: 'vocal' },
  { id: 'short_pause', syntax: '[short pause]', label: 'Short pause', category: 'pause' },
  { id: 'pause_0_5s', syntax: '[pause 0.5s]', label: 'Pause 0.5s', category: 'pause' },
  { id: 'pause', syntax: '[pause]', label: 'Pause', category: 'pause' },
  { id: 'pause_1s', syntax: '[pause 1s]', label: 'Pause 1s', category: 'pause' },
  { id: 'long_pause', syntax: '[long pause]', label: 'Long pause', category: 'pause' },
] as const;

export const MINIMAX_EMOTIONS = [
  'auto',
  'neutral',
  'happy',
  'sad',
  'angry',
  'fearful',
  'disgusted',
  'surprised',
  'calm',
  'fluent',
  'whisper',
] as const;

export type MinimaxEmotion = (typeof MINIMAX_EMOTIONS)[number];

export const CHATTERBOX_PRO_PITCHES = [
  'x-low',
  'low',
  'medium',
  'high',
  'x-high',
] as const;

export type ChatterboxProPitch = (typeof CHATTERBOX_PRO_PITCHES)[number];

export interface TtsEngineCapabilities {
  voiceClone: boolean;
  presets: boolean;
  voiceDesign: boolean;
  styleInstruction: boolean;
  emotionEnum: readonly string[];
  exaggeration: boolean;
  pitch: 'none' | 'enum' | 'semitones';
  speed: boolean;
  /** Tag IDs from `INLINE_TAG_CATALOG` accepted natively or cleanly mapped for this engine. */
  inlineTags: readonly string[];
  multiSpeakerNative: boolean;
}

export interface TtsEngineSpec {
  id: TtsEngineId;
  name: string;
  shortName: string;
  tagline: string;
  replicateSlug: string;
  creditMultiplier: number;
  sampleRateHz: number;
  maxCharsPerJob: number;
  languageSummary: string;
  englishOnly: boolean;
  capabilities: TtsEngineCapabilities;
}

export const TTS_ENGINES: readonly TtsEngineSpec[] = [
  {
    id: 'qwen3_tts',
    name: 'Qwen3-TTS',
    shortName: 'Qwen3',
    tagline: 'Instant voice cloning, Voice Design & 10-language narration',
    replicateSlug: 'qwen/qwen3-tts',
    creditMultiplier: 1.0,
    sampleRateHz: 24000,
    maxCharsPerJob: 2500,
    languageSummary: '10 languages',
    englishOnly: false,
    capabilities: {
      voiceClone: true,
      presets: true,
      voiceDesign: true,
      styleInstruction: true,
      emotionEnum: [],
      exaggeration: false,
      pitch: 'none',
      speed: false,
      inlineTags: ['short_pause', 'pause', 'long_pause'],
      multiSpeakerNative: false,
    },
  },
  {
    id: 'gemini_38_flash',
    name: 'Gemini 3.8 Flash',
    shortName: 'Gemini 3.8',
    tagline: 'Expressive studio presets across 130+ languages with vocal tags',
    replicateSlug: 'google/gemini-3.8-flash-tts',
    creditMultiplier: 1.25,
    sampleRateHz: 24000,
    maxCharsPerJob: 2500,
    languageSummary: '130+ languages',
    englishOnly: false,
    capabilities: {
      voiceClone: false,
      presets: true,
      voiceDesign: false,
      styleInstruction: true,
      emotionEnum: [],
      exaggeration: false,
      pitch: 'none',
      speed: false,
      inlineTags: [
        'laugh',
        'chuckle',
        'sigh',
        'gasp',
        'cough',
        'short_pause',
        'pause',
        'long_pause',
      ],
      multiSpeakerNative: true,
    },
  },
  {
    id: 'chatterbox_turbo',
    name: 'Chatterbox Turbo',
    shortName: 'Turbo',
    tagline: 'English zero-shot cloning with native laugh, sigh & cough tags',
    replicateSlug: 'resemble-ai/chatterbox-turbo',
    creditMultiplier: 1.5,
    sampleRateHz: 24000,
    maxCharsPerJob: 2000,
    languageSummary: 'English',
    englishOnly: true,
    capabilities: {
      voiceClone: true,
      presets: true,
      voiceDesign: false,
      styleInstruction: false,
      emotionEnum: [],
      exaggeration: false,
      pitch: 'none',
      speed: false,
      inlineTags: [
        'laugh',
        'chuckle',
        'sigh',
        'gasp',
        'cough',
        'clear_throat',
        'short_pause',
        'pause',
      ],
      multiSpeakerNative: false,
    },
  },
  {
    id: 'chatterbox_pro',
    name: 'Chatterbox Pro',
    shortName: 'Chatterbox Pro',
    tagline: 'High-fidelity English studio voices with exaggeration & pitch control',
    replicateSlug: 'resemble-ai/chatterbox-pro',
    creditMultiplier: 2.0,
    sampleRateHz: 24000,
    maxCharsPerJob: 2500,
    languageSummary: 'English',
    englishOnly: true,
    capabilities: {
      voiceClone: false,
      presets: true,
      voiceDesign: false,
      styleInstruction: false,
      emotionEnum: [],
      exaggeration: true,
      pitch: 'enum',
      speed: false,
      inlineTags: ['short_pause', 'pause', 'long_pause'],
      multiSpeakerNative: false,
    },
  },
  {
    id: 'minimax_28_turbo',
    name: 'MiniMax Speech 2.8',
    shortName: 'MiniMax 2.8',
    tagline: 'Multilingual acting presets with emotion selector, speed & timed pauses',
    replicateSlug: 'minimax/speech-2.8-turbo',
    creditMultiplier: 2.5,
    sampleRateHz: 32000,
    maxCharsPerJob: 2500,
    languageSummary: '40+ languages',
    englishOnly: false,
    capabilities: {
      voiceClone: false,
      presets: true,
      voiceDesign: false,
      styleInstruction: false,
      emotionEnum: MINIMAX_EMOTIONS,
      exaggeration: false,
      pitch: 'semitones',
      speed: true,
      inlineTags: [
        'laugh',
        'chuckle',
        'sigh',
        'gasp',
        'cough',
        'clear_throat',
        'short_pause',
        'pause_0_5s',
        'pause',
        'pause_1s',
        'long_pause',
      ],
      multiSpeakerNative: false,
    },
  },
] as const;

const ENGINE_MAP = new Map<TtsEngineId, TtsEngineSpec>(
  TTS_ENGINES.map((engine) => [engine.id, engine])
);

export function isValidEngineId(raw: unknown): raw is TtsEngineId {
  return typeof raw === 'string' && ENGINE_MAP.has(raw as TtsEngineId);
}

export function getEngineSpec(id: TtsEngineId): TtsEngineSpec {
  return ENGINE_MAP.get(id) ?? ENGINE_MAP.get(DEFAULT_TTS_ENGINE)!;
}

/** Credits charged for a job on `engineId`; rounds fractional multipliers up to the next integer credit. */
export function calculateEngineCredits(charCount: number, engineId: TtsEngineId): number {
  if (!Number.isFinite(charCount) || charCount <= 0) return 0;
  return Math.max(0, Math.ceil(charCount * getEngineSpec(engineId).creditMultiplier));
}

export function getSupportedTagsForEngine(engineId: TtsEngineId): readonly InlineTagOption[] {
  const allowed = new Set(getEngineSpec(engineId).capabilities.inlineTags);
  return INLINE_TAG_CATALOG.filter((tag) => allowed.has(tag.id));
}
