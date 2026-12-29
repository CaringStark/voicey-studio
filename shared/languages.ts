export interface LanguageOption {
  value: string;
  label: string;
}

export const SUPPORTED_LANGUAGES: readonly LanguageOption[] = [
  { value: 'English', label: 'English' },
  { value: 'Chinese', label: 'Chinese (Mandarin)' },
  { value: 'Japanese', label: 'Japanese' },
  { value: 'Korean', label: 'Korean' },
  { value: 'German', label: 'German' },
  { value: 'French', label: 'French' },
  { value: 'Spanish', label: 'Spanish' },
  { value: 'Russian', label: 'Russian' },
  { value: 'Portuguese', label: 'Portuguese' },
  { value: 'Italian', label: 'Italian' },
] as const;

export const DEFAULT_NARRATOR_ID = 'voice_narrator_01';
export const DEFAULT_NARRATOR_NAME = 'Alex - Studio Narrator';
export const DEFAULT_NARRATOR_AUDIO = 'sample_narrator.wav';
export const DEFAULT_NARRATOR_DURATION_SEC = 8.08;
