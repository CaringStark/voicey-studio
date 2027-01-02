import type { TtsEngineId } from './engines';

export interface PresetSpeakerOption {
  id: string;
  name: string;
  description: string;
  defaultLanguage: string;
  engine: TtsEngineId;
  gender?: 'female' | 'male' | 'neutral';
  tags?: readonly string[];
  previewUrl?: string;
}

/** Canonical speaker enum supported by Replicate `qwen/qwen3-tts` custom_voice mode. */
export const CUSTOM_PRESET_SPEAKERS: readonly PresetSpeakerOption[] = [
  {
    id: 'Serena',
    name: 'Serena',
    description: 'Warm, poised female studio narrator',
    defaultLanguage: 'English',
    engine: 'qwen3_tts',
    gender: 'female',
    tags: ['warm', 'narrator'],
    previewUrl: '/samples/presets/Serena.wav',
  },
  {
    id: 'Ryan',
    name: 'Ryan',
    description: 'Clear, balanced male presenter voice',
    defaultLanguage: 'English',
    engine: 'qwen3_tts',
    gender: 'male',
    tags: ['clear', 'presenter'],
    previewUrl: '/samples/presets/Ryan.wav',
  },
  {
    id: 'Vivian',
    name: 'Vivian',
    description: 'Crisp conversational narrator',
    defaultLanguage: 'English',
    engine: 'qwen3_tts',
    gender: 'female',
    tags: ['crisp', 'conversational'],
    previewUrl: '/samples/presets/Vivian.wav',
  },
  {
    id: 'Aiden',
    name: 'Aiden',
    description: 'Friendly modern male voice',
    defaultLanguage: 'English',
    engine: 'qwen3_tts',
    gender: 'male',
    tags: ['friendly', 'modern'],
    previewUrl: '/samples/presets/Aiden.wav',
  },
  {
    id: 'Dylan',
    name: 'Dylan',
    description: 'Energetic upbeat storyteller',
    defaultLanguage: 'English',
    engine: 'qwen3_tts',
    gender: 'male',
    tags: ['energetic', 'storyteller'],
    previewUrl: '/samples/presets/Dylan.wav',
  },
  {
    id: 'Eric',
    name: 'Eric',
    description: 'Deep, calm broadcast announcer',
    defaultLanguage: 'English',
    engine: 'qwen3_tts',
    gender: 'male',
    tags: ['deep', 'broadcast'],
    previewUrl: '/samples/presets/Eric.wav',
  },
  {
    id: 'Sohee',
    name: 'Sohee',
    description: 'Expressive multilingual voice',
    defaultLanguage: 'Korean',
    engine: 'qwen3_tts',
    gender: 'female',
    tags: ['expressive', 'multilingual'],
    previewUrl: '/samples/presets/Sohee.wav',
  },
  {
    id: 'Ono_anna',
    name: 'Ono Anna',
    description: 'Gentle clear Japanese & multilingual voice',
    defaultLanguage: 'Japanese',
    engine: 'qwen3_tts',
    gender: 'female',
    tags: ['gentle', 'multilingual'],
    previewUrl: '/samples/presets/Ono_anna.wav',
  },
  {
    id: 'Uncle_fu',
    name: 'Uncle Fu',
    description: 'Rich seasoned storyteller timbre',
    defaultLanguage: 'Chinese',
    engine: 'qwen3_tts',
    gender: 'male',
    tags: ['rich', 'storyteller'],
    previewUrl: '/samples/presets/Uncle_fu.wav',
  },
] as const;

export const GEMINI_PRESET_SPEAKERS: readonly PresetSpeakerOption[] = [
  {
    id: 'Kore',
    name: 'Kore',
    description: 'Firm, clear studio voice with expressive acting range',
    defaultLanguage: 'English',
    engine: 'gemini_38_flash',
    gender: 'female',
    tags: ['firm', 'studio'],
  },
  {
    id: 'Puck',
    name: 'Puck',
    description: 'Upbeat, animated conversational performer',
    defaultLanguage: 'English',
    engine: 'gemini_38_flash',
    gender: 'male',
    tags: ['upbeat', 'animated'],
  },
  {
    id: 'Aoede',
    name: 'Aoede',
    description: 'Breezy, warm podcast and storytelling voice',
    defaultLanguage: 'English',
    engine: 'gemini_38_flash',
    gender: 'female',
    tags: ['warm', 'podcast'],
  },
  {
    id: 'Fenrir',
    name: 'Fenrir',
    description: 'Excitable, punchy dramatic delivery',
    defaultLanguage: 'English',
    engine: 'gemini_38_flash',
    gender: 'male',
    tags: ['excitable', 'dramatic'],
  },
  {
    id: 'Zephyr',
    name: 'Zephyr',
    description: 'Bright, friendly modern explainer voice',
    defaultLanguage: 'English',
    engine: 'gemini_38_flash',
    gender: 'female',
    tags: ['bright', 'friendly'],
  },
  {
    id: 'Charon',
    name: 'Charon',
    description: 'Calm, informative documentary narrator',
    defaultLanguage: 'English',
    engine: 'gemini_38_flash',
    gender: 'male',
    tags: ['calm', 'documentary'],
  },
  {
    id: 'Leda',
    name: 'Leda',
    description: 'Youthful, natural creator voice',
    defaultLanguage: 'English',
    engine: 'gemini_38_flash',
    gender: 'female',
    tags: ['youthful', 'creator'],
  },
  {
    id: 'Orus',
    name: 'Orus',
    description: 'Grounded, resonant authoritative voice',
    defaultLanguage: 'English',
    engine: 'gemini_38_flash',
    gender: 'male',
    tags: ['resonant', 'authoritative'],
  },
] as const;

export const CHATTERBOX_TURBO_PRESET_SPEAKERS: readonly PresetSpeakerOption[] = [
  {
    id: 'Andy',
    name: 'Andy',
    description: 'Natural English voice supporting inline vocal sounds',
    defaultLanguage: 'English',
    engine: 'chatterbox_turbo',
    gender: 'male',
    tags: ['natural', 'expressive'],
  },
] as const;

export const CHATTERBOX_PRO_PRESET_SPEAKERS: readonly PresetSpeakerOption[] = [
  {
    id: 'Luna',
    name: 'Luna',
    description: 'Polished, expressive English studio lead',
    defaultLanguage: 'English',
    engine: 'chatterbox_pro',
    gender: 'female',
    tags: ['polished', 'studio'],
  },
  {
    id: 'Ember',
    name: 'Ember',
    description: 'Warm, cinematic storytelling voice',
    defaultLanguage: 'English',
    engine: 'chatterbox_pro',
    gender: 'female',
    tags: ['warm', 'cinematic'],
  },
  {
    id: 'Hem',
    name: 'Hem',
    description: 'Measured, articulate narration voice',
    defaultLanguage: 'English',
    engine: 'chatterbox_pro',
    gender: 'male',
    tags: ['articulate', 'narration'],
  },
  {
    id: 'Aurora',
    name: 'Aurora',
    description: 'Bright, airy voice ideal for promos and shorts',
    defaultLanguage: 'English',
    engine: 'chatterbox_pro',
    gender: 'female',
    tags: ['bright', 'promo'],
  },
  {
    id: 'Cliff',
    name: 'Cliff',
    description: 'Deep, grounded trailer and commercial baritone',
    defaultLanguage: 'English',
    engine: 'chatterbox_pro',
    gender: 'male',
    tags: ['deep', 'commercial'],
  },
  {
    id: 'Josh',
    name: 'Josh',
    description: 'Relaxed, conversational YouTube host',
    defaultLanguage: 'English',
    engine: 'chatterbox_pro',
    gender: 'male',
    tags: ['conversational', 'host'],
  },
  {
    id: 'William (Whispering)',
    name: 'William (Whispering)',
    description: 'Intimate whispered delivery for suspense and ASMR',
    defaultLanguage: 'English',
    engine: 'chatterbox_pro',
    gender: 'male',
    tags: ['whisper', 'suspense'],
  },
  {
    id: 'Orion',
    name: 'Orion',
    description: 'Confident, smooth explainer voice',
    defaultLanguage: 'English',
    engine: 'chatterbox_pro',
    gender: 'male',
    tags: ['confident', 'explainer'],
  },
  {
    id: 'Ken',
    name: 'Ken',
    description: 'Crisp, upbeat broadcast personality',
    defaultLanguage: 'English',
    engine: 'chatterbox_pro',
    gender: 'male',
    tags: ['crisp', 'upbeat'],
  },
] as const;

export const MINIMAX_PRESET_SPEAKERS: readonly PresetSpeakerOption[] = [
  {
    id: 'English_expressive_narrator',
    name: 'Expressive Narrator',
    description: 'Dynamic audiobook and dramatic storytelling actor',
    defaultLanguage: 'English',
    engine: 'minimax_28_turbo',
    gender: 'male',
    tags: ['dramatic', 'audiobook'],
  },
  {
    id: 'Friendly_Person',
    name: 'Friendly Host',
    description: 'Approachable, natural conversational speaker',
    defaultLanguage: 'English',
    engine: 'minimax_28_turbo',
    gender: 'neutral',
    tags: ['friendly', 'conversational'],
  },
  {
    id: 'Deep_Voice_Man',
    name: 'Deep Voice Man',
    description: 'Rich low-register announcer and trailer lead',
    defaultLanguage: 'English',
    engine: 'minimax_28_turbo',
    gender: 'male',
    tags: ['deep', 'trailer'],
  },
  {
    id: 'Wise_Woman',
    name: 'Wise Woman',
    description: 'Composed, thoughtful mentor and narrator',
    defaultLanguage: 'English',
    engine: 'minimax_28_turbo',
    gender: 'female',
    tags: ['composed', 'mentor'],
  },
  {
    id: 'English_Wiselady',
    name: 'Lady Narrator',
    description: 'Refined, expressive English storyteller',
    defaultLanguage: 'English',
    engine: 'minimax_28_turbo',
    gender: 'female',
    tags: ['refined', 'storyteller'],
  },
  {
    id: 'Calm_Woman',
    name: 'Calm Woman',
    description: 'Soothing, unhurried voice for wellness and explainers',
    defaultLanguage: 'English',
    engine: 'minimax_28_turbo',
    gender: 'female',
    tags: ['calm', 'wellness'],
  },
  {
    id: 'Lively_Girl',
    name: 'Lively Girl',
    description: 'Energetic, bright creator voice for social clips',
    defaultLanguage: 'English',
    engine: 'minimax_28_turbo',
    gender: 'female',
    tags: ['energetic', 'social'],
  },
  {
    id: 'Patient_Man',
    name: 'Patient Man',
    description: 'Steady, reassuring guide and educator',
    defaultLanguage: 'English',
    engine: 'minimax_28_turbo',
    gender: 'male',
    tags: ['steady', 'educator'],
  },
] as const;

export const ALL_PRESET_SPEAKERS: readonly PresetSpeakerOption[] = [
  ...CUSTOM_PRESET_SPEAKERS,
  ...GEMINI_PRESET_SPEAKERS,
  ...CHATTERBOX_TURBO_PRESET_SPEAKERS,
  ...CHATTERBOX_PRO_PRESET_SPEAKERS,
  ...MINIMAX_PRESET_SPEAKERS,
] as const;

export function getPresetSpeakersByEngine(engine: TtsEngineId): readonly PresetSpeakerOption[] {
  return ALL_PRESET_SPEAKERS.filter((s) => s.engine === engine);
}

/**
 * Matches a preset speaker id case-insensitively. When `engine` is given, only presets
 * belonging to that engine match so cross-engine speaker mismatches fail validation.
 */
export function findPresetSpeaker(
  id: string,
  engine?: TtsEngineId
): PresetSpeakerOption | undefined {
  const normalized = id.trim().toLowerCase();
  return ALL_PRESET_SPEAKERS.find(
    (s) => s.id.toLowerCase() === normalized && (engine === undefined || s.engine === engine)
  );
}
