export interface PresetSpeakerOption {
  id: string;
  name: string;
  description: string;
  defaultLanguage: string;
  previewUrl?: string;
}

/**
 * Canonical speaker enum supported by Replicate `qwen/qwen3-tts` custom_voice mode.
 */
export const CUSTOM_PRESET_SPEAKERS: readonly PresetSpeakerOption[] = [
  {
    id: 'Serena',
    name: 'Serena',
    description: 'Warm, poised female studio narrator',
    defaultLanguage: 'English',
    previewUrl: '/samples/presets/Serena.wav',
  },
  {
    id: 'Ryan',
    name: 'Ryan',
    description: 'Clear, balanced male presenter voice',
    defaultLanguage: 'English',
    previewUrl: '/samples/presets/Ryan.wav',
  },
  {
    id: 'Vivian',
    name: 'Vivian',
    description: 'Crisp conversational narrator',
    defaultLanguage: 'English',
    previewUrl: '/samples/presets/Vivian.wav',
  },
  {
    id: 'Aiden',
    name: 'Aiden',
    description: 'Friendly modern male voice',
    defaultLanguage: 'English',
    previewUrl: '/samples/presets/Aiden.wav',
  },
  {
    id: 'Dylan',
    name: 'Dylan',
    description: 'Energetic upbeat storyteller',
    defaultLanguage: 'English',
    previewUrl: '/samples/presets/Dylan.wav',
  },
  {
    id: 'Eric',
    name: 'Eric',
    description: 'Deep, calm broadcast announcer',
    defaultLanguage: 'English',
    previewUrl: '/samples/presets/Eric.wav',
  },
  {
    id: 'Sohee',
    name: 'Sohee',
    description: 'Expressive multilingual voice',
    defaultLanguage: 'Korean',
    previewUrl: '/samples/presets/Sohee.wav',
  },
  {
    id: 'Ono_anna',
    name: 'Ono Anna',
    description: 'Gentle clear Japanese & multilingual voice',
    defaultLanguage: 'Japanese',
    previewUrl: '/samples/presets/Ono_anna.wav',
  },
  {
    id: 'Uncle_fu',
    name: 'Uncle Fu',
    description: 'Rich seasoned storyteller timbre',
    defaultLanguage: 'Chinese',
    previewUrl: '/samples/presets/Uncle_fu.wav',
  },
] as const;

export function findPresetSpeaker(id: string): PresetSpeakerOption | undefined {
  return CUSTOM_PRESET_SPEAKERS.find(
    (s) => s.id.toLowerCase() === id.trim().toLowerCase()
  );
}
