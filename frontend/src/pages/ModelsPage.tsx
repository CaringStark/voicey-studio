import React, { useEffect, useState } from 'react';
import { Cloud, Cpu, HardDrive, Sparkles } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../../../shared';
import { useIsLocalEngine } from '../stores/useRuntimeStore';
import { apiService } from '../services/api';
import { useAppStore } from '../stores/useAppStore';
import type { ModelInfo } from '../types';

const CLOUD_MODELS: ModelInfo[] = [
  {
    id: 'qwen3-tts-cloud',
    name: 'Qwen3-TTS',
    provider: 'replicate',
    local: false,
    status: 'loaded',
    vram_required_gb: 12.1,
    capabilities: ['voice_clone', 'custom_voice', 'voice_design', 'style_direction'],
  },
  {
    id: 'whisper-large-v3',
    name: 'OpenAI Whisper',
    provider: 'replicate',
    local: false,
    status: 'loaded',
    vram_required_gb: 8.0,
    capabilities: ['auto_transcribe', 'language_detection'],
  },
];

const FALLBACK_DESKTOP_MODELS: ModelInfo[] = [
  {
    id: 'qwen3-tts-0.6b',
    name: 'Qwen3-TTS 0.6B Base',
    provider: 'local',
    local: true,
    status: 'available',
    vram_required_gb: 2.0,
    capabilities: ['tts', 'voice_cloning', 'multilingual'],
  },
];

export const ModelsPage: React.FC = () => {
  const { health } = useAppStore();
  const isLocalEngine = useIsLocalEngine();
  const [localModels, setLocalModels] = useState<ModelInfo[] | null>(null);

  useEffect(() => {
    if (!isLocalEngine) return;
    let active = true;
    apiService
      .getModels()
      .then((list) => {
        if (active && list.length > 0) setLocalModels(list);
      })
      .catch(() => {
        // Keep fallback card when local ML daemon is booting
      });
    return () => {
      active = false;
    };
  }, [isLocalEngine, health?.model_loaded]);

  const models = isLocalEngine ? (localModels ?? FALLBACK_DESKTOP_MODELS) : CLOUD_MODELS;

  return (
    <div className="px-4 sm:px-8 py-5 sm:py-8 space-y-6 max-w-5xl mx-auto">
      <div className="pb-4 border-b border-(--color-border)/50">
        <h3 className="text-[20px] font-semibold tracking-tight text-(--color-text)">
          Engine Registry
        </h3>
        <p className="text-xs sm:text-sm text-(--color-text-secondary) mt-0.5">
          {isLocalEngine
            ? 'Local PyTorch models running privately on your hardware.'
            : `Managed neural speech and transcription pipeline supporting ${SUPPORTED_LANGUAGES.length} languages.`}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        {models.map((model, idx) => {
          const isLoaded = !isLocalEngine
            ? Boolean(health?.model_loaded ?? true)
            : model.status === 'loaded' || Boolean(health?.model_loaded);
          const isSpeechEngine = idx === 0;

          return (
            <article
              key={model.id}
              className={[
                'rounded-[22px] p-5 sm:p-6 space-y-4',
                isSpeechEngine ? 'voicey-glass-featured' : 'voicey-glass-card',
              ].join(' ')}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-[14px] bg-(--color-primary-soft) border border-(--color-system-blue)/30 text-(--color-system-blue) flex items-center justify-center shrink-0">
                    {model.local ? (
                      <HardDrive className="w-5 h-5" />
                    ) : isSpeechEngine ? (
                      <Cloud className="w-5 h-5" />
                    ) : (
                      <Sparkles className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-semibold text-sm text-(--color-text) truncate">
                      {model.name}
                    </h4>
                    <p className="text-xs text-(--color-text-secondary) mt-0.5">
                      {model.local ? 'Local Offline PyTorch' : 'Cloud Managed'}
                    </p>
                  </div>
                </div>

                <span
                  className={[
                    'shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-full inline-flex items-center gap-1.5',
                    isLoaded
                      ? 'bg-(--color-success-soft) text-(--color-success)'
                      : 'voicey-glass-pill text-(--color-text-secondary)',
                  ].join(' ')}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isLoaded ? 'bg-(--color-success)' : 'bg-(--color-warning)'
                    }`}
                  />
                  {isLoaded ? (isLocalEngine ? 'Ready' : 'Cloud Ready') : 'Initializing'}
                </span>
              </div>

              <div className="voicey-glass-inner rounded-[14px] p-3.5 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="text-(--color-text-tertiary) block text-[10px] uppercase tracking-wider font-medium">
                    {isLocalEngine ? 'Min VRAM' : 'Output'}
                  </span>
                  <span className="font-mono-tabular font-semibold text-(--color-text) mt-0.5 block">
                    {isLocalEngine ? `${model.vram_required_gb.toFixed(1)} GB` : '24 kHz WAV'}
                  </span>
                </div>

                <div className="min-w-0">
                  <span className="text-(--color-text-tertiary) block text-[10px] uppercase tracking-wider font-medium">
                    Compute
                  </span>
                  <span className="font-semibold text-(--color-text) truncate block mt-0.5">
                    {isLocalEngine ? health?.device || 'Local GPU' : 'Managed GPU'}
                  </span>
                </div>

                <div>
                  <span className="text-(--color-text-tertiary) block text-[10px] uppercase tracking-wider font-medium">
                    {isLocalEngine ? 'VRAM Used' : 'Languages'}
                  </span>
                  <span className="font-mono-tabular font-semibold text-(--color-system-blue) mt-0.5 block">
                    {isLocalEngine
                      ? health?.vram
                        ? `${health.vram.allocated_gb.toFixed(2)} GB`
                        : '—'
                      : `${SUPPORTED_LANGUAGES.length} langs`}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {model.capabilities.map((cap) => (
                  <span
                    key={cap}
                    className="voicey-glass-pill text-[11px] font-medium text-(--color-text-secondary) px-2.5 py-0.5 rounded-full capitalize inline-flex items-center gap-1"
                  >
                    <Cpu className="w-3 h-3 text-(--color-system-blue)" />
                    {cap.replace(/_/g, ' ')}
                  </span>
                ))}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
