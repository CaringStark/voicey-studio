import type { TtsEngineId, TtsMode } from '../../../shared';

export interface VRAMInfo {
  allocated_gb: number;
  reserved_gb: number;
  max_allocated_gb: number;
}

export interface HealthStatus {
  status: 'ready' | 'loading' | 'idle' | 'error';
  device: string;
  model_loaded: boolean;
  active_model: string;
  vram: VRAMInfo;
  cpu_percent: number;
  ram_used_gb: number;
  ram_total_gb: number;
}

export interface SynthesisRequest {
  text: string;
  language: string;
  voice_id?: string;
  reference_audio_path?: string;
  reference_text?: string;
  speed: number;
  temperature: number;
  seed?: number | null;
}

export interface SynthesisMetrics {
  generation_time_sec: number;
  audio_duration_sec: number;
  rtf: number;
  text_char_count: number;
  vram_allocated_gb: number;
}

export interface SynthesisResult {
  generation_id: string;
  status: string;
  audio_url: string;
  audio_file_path: string;
  sample_rate: number;
  metrics: SynthesisMetrics;
  input_text?: string;
  voice_name?: string;
  created_at?: string;
}

export interface VoiceProfile {
  id: string;
  name: string;
  language: string;
  reference_file_path: string;
  reference_text?: string;
  duration_seconds: number;
  sample_rate: number;
  consent_acknowledged: boolean;
  is_preset?: boolean;
  audio_url?: string;
  preview_available?: boolean;
}

export interface ModelInfo {
  id: string;
  name: string;
  provider: string;
  local: boolean;
  status: 'loaded' | 'available' | 'downloading';
  vram_required_gb: number;
  capabilities: string[];
}

export interface GenerationHistoryItem {
  id: string;
  input_text: string;
  voice_name: string;
  model_name: string;
  provider: string;
  audio_url: string;
  audio_duration: number;
  generation_time: number;
  rtf: number;
  vram_used: number;
  engine?: TtsEngineId;
  credits_charged?: number;
  mode?: TtsMode;
  language?: string;
  created_at: string;
}

export type NavTab =
  | 'generate'
  | 'voices'
  | 'voice_clone'
  | 'voice_design'
  | 'history'
  | 'benchmark'
  | 'settings';

export type { TtsEngineId, TtsMode, PresetSpeakerOption } from '../../../shared';
