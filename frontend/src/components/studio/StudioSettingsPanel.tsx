import React, { useState } from 'react';
import {
  ChevronRight,
  Mic,
  Pause,
  Play,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  MINIMAX_EMOTIONS,
  SUPPORTED_LANGUAGES,
  getEngineSpec,
  getPublicVoiceTier,
} from '../../../../shared';
import { useSingleAudioPreview } from '../../hooks/useSingleAudioPreview';
import { getApiBaseUrl } from '../../services/api';
import { useAppStore } from '../../stores/useAppStore';
import { useWorkspaceStore, type DialogueBlock } from '../../stores/useWorkspaceStore';
import { CustomSelect, type SelectOption } from '../common/CustomSelect';
import { SegmentedPill } from '../web/SegmentedPill';

const EXTENDED_LANGUAGE_OPTIONS: SelectOption[] = [
  ...SUPPORTED_LANGUAGES,
  { value: 'Arabic', label: 'Arabic' },
  { value: 'Hindi', label: 'Hindi' },
  { value: 'Swahili', label: 'Swahili' },
  { value: 'Yoruba', label: 'Yoruba' },
  { value: 'Igbo', label: 'Igbo' },
  { value: 'Hausa', label: 'Hausa' },
  { value: 'Turkish', label: 'Turkish' },
  { value: 'Dutch', label: 'Dutch' },
  { value: 'Polish', label: 'Polish' },
  { value: 'Vietnamese', label: 'Vietnamese' },
  { value: 'Indonesian', label: 'Indonesian' },
];

const MOOD_OPTIONS: SelectOption[] = MINIMAX_EMOTIONS.map((e) => ({
  value: e,
  label: e.charAt(0).toUpperCase() + e.slice(1),
}));

const EXPRESSIVENESS_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'high', label: 'High' },
] as const;

function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'VC'
  );
}

interface StudioSettingsPanelProps {
  block: DialogueBlock;
  onOpenVoicePicker: () => void;
  defaultTab?: 'settings' | 'history';
  hideTabs?: boolean;
}

export const StudioSettingsPanel: React.FC<StudioSettingsPanelProps> = ({
  block,
  onOpenVoicePicker,
  defaultTab = 'settings',
  hideTabs = false,
}) => {
  const { history, setActiveTab, initAppData } = useAppStore();
  const {
    blocks,
    updateBlock,
    applyVoiceToMatchingSpeakers,
    setApplyVoiceToMatchingSpeakers,
    setClonedVoiceDeliveryMode,
  } = useWorkspaceStore();
  const { playingId, toggle: togglePreview } = useSingleAudioPreview();
  const [panelTab, setPanelTab] = useState<'settings' | 'history'>(defaultTab);
  const [refreshing, setRefreshing] = useState(false);

  const spec = getEngineSpec(block.engine);
  const tier = getPublicVoiceTier(block.engine);
  const languageOptions: SelectOption[] =
    block.engine === 'gemini_38_flash' || block.engine === 'minimax_28_turbo'
      ? EXTENDED_LANGUAGE_OPTIONS
      : [...SUPPORTED_LANGUAGES];

  const expressivenessValue: 'low' | 'balanced' | 'high' =
    block.exaggeration <= 0.4 ? 'low' : block.exaggeration >= 0.7 ? 'high' : 'balanced';

  const handleRefreshHistory = async () => {
    setRefreshing(true);
    try {
      await initAppData();
    } finally {
      setRefreshing(false);
    }
  };

  const activeTabView = hideTabs ? defaultTab : panelTab;

  return (
    <aside
      aria-label="Studio Settings"
      className="voicey-glass-card rounded-[22px] p-4 sm:p-5 space-y-5"
    >
      {!hideTabs && (
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-(--color-border)/50">
          <div className="flex items-center gap-4 text-xs font-medium">
            <button
              type="button"
              onClick={() => setPanelTab('settings')}
              className={[
                'pb-1 border-b-2 -mb-[13px] transition-colors cursor-pointer',
                panelTab === 'settings'
                  ? 'text-(--color-text) border-(--color-system-blue)'
                  : 'text-(--color-text-secondary) border-transparent hover:text-(--color-text)',
              ].join(' ')}
            >
              Settings
            </button>
            <button
              type="button"
              onClick={() => setPanelTab('history')}
              className={[
                'pb-1 border-b-2 -mb-[13px] transition-colors cursor-pointer',
                panelTab === 'history'
                  ? 'text-(--color-text) border-(--color-system-blue)'
                  : 'text-(--color-text-secondary) border-transparent hover:text-(--color-text)',
              ].join(' ')}
            >
              History
            </button>
          </div>

          {panelTab === 'history' && (
            <button
              type="button"
              onClick={() => void handleRefreshHistory()}
              disabled={refreshing}
              aria-label="Refresh history"
              className="text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer disabled:opacity-45"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>
      )}

      {activeTabView === 'history' ? (
        <div className="space-y-2 max-h-[60dvh] overflow-y-auto pr-0.5">
          {history.length === 0 ? (
            <p className="py-8 text-center text-xs text-(--color-text-tertiary)">
              Your generated takes will appear here.
            </p>
          ) : (
            history.slice(0, 15).map((item) => {
              const url = item.audio_url.startsWith('http')
                ? item.audio_url
                : `${getApiBaseUrl().replace(/\/api\/v1$/, '')}${item.audio_url}`;
              const isPlaying = playingId === `panel:${item.id}`;
              return (
                <div
                  key={item.id}
                  className="voicey-glass-inner rounded-2xl p-3 flex items-start gap-2.5"
                >
                  <button
                    type="button"
                    onClick={() => togglePreview(`panel:${item.id}`, url)}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className={[
                      'w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 cursor-pointer',
                      isPlaying
                        ? 'bg-(--color-system-blue) text-white'
                        : 'voicey-glass-pill text-(--color-system-blue)',
                    ].join(' ')}
                  >
                    {isPlaying ? (
                      <Pause className="w-3 h-3" />
                    ) : (
                      <Play className="w-3 h-3 ml-0.5 fill-current" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-(--color-text) line-clamp-2">
                      {item.input_text}
                    </p>
                    <p className="text-[11px] text-(--color-text-secondary) mt-1 truncate">
                      {item.voice_name}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Quick 2-up links to Clone & Design */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('voice_clone')}
              className="voicey-glass-inner hover:border-(--color-system-blue)/40 rounded-2xl px-3 py-2.5 flex items-center gap-2 text-xs font-medium text-(--color-text) cursor-pointer transition-colors"
            >
              <Mic className="w-3.5 h-3.5 text-(--color-system-blue) shrink-0" />
              <span className="truncate">Voice Clone</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('voice_design')}
              className="voicey-glass-inner hover:border-(--color-system-blue)/40 rounded-2xl px-3 py-2.5 flex items-center gap-2 text-xs font-medium text-(--color-text) cursor-pointer transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-(--color-system-blue) shrink-0" />
              <span className="truncate">Voice Design</span>
            </button>
          </div>

          {/* Active Voice Card */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-(--color-text-secondary)">Voice</span>
              {blocks.length > 1 && (
                <label className="inline-flex items-center gap-2 text-[11px] text-(--color-text-secondary) cursor-pointer select-none">
                  <span>All matching clips</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={applyVoiceToMatchingSpeakers}
                    onClick={() => setApplyVoiceToMatchingSpeakers(!applyVoiceToMatchingSpeakers)}
                    className={[
                      'relative w-8 h-4.5 rounded-full transition-colors cursor-pointer',
                      applyVoiceToMatchingSpeakers ? 'bg-(--color-system-blue)' : 'bg-(--color-border)',
                    ].join(' ')}
                  >
                    <span
                      className={[
                        'block w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-transform',
                        applyVoiceToMatchingSpeakers ? 'translate-x-4' : 'translate-x-0.5',
                      ].join(' ')}
                    />
                  </button>
                </label>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenVoicePicker}
              className="w-full voicey-glass-inner hover:border-(--color-system-blue)/40 rounded-2xl p-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-(--color-primary-soft) border border-(--color-system-blue)/30 flex items-center justify-center text-xs font-semibold text-(--color-system-blue) shrink-0">
                  {getInitials(block.voiceName)}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-(--color-text) truncate">
                    {block.voiceName}
                  </div>
                  <div className="text-[11px] text-(--color-text-secondary) truncate">
                    {tier} · {spec.englishOnly ? 'English' : block.language}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-(--color-text-tertiary) shrink-0" />
            </button>
          </div>

          {/* Delivery Style (cloned voices only — hides underlying model switch) */}
          {block.voiceMode === 'voice_clone' && (
            <div className="space-y-2">
              <span className="text-xs font-medium text-(--color-text-secondary) block">
                Delivery Style
              </span>
              <SegmentedPill
                ariaLabel="Cloned voice delivery style"
                layoutId="clone-delivery-pill"
                value={block.engine === 'chatterbox_turbo' ? 'expressive' : 'natural'}
                onChange={(mode) => setClonedVoiceDeliveryMode(block.id, mode)}
                options={[
                  { value: 'natural', label: 'Natural' },
                  { value: 'expressive', label: 'Expressive' },
                ]}
                fullWidth
              />
              <p className="text-[11px] text-(--color-text-tertiary)">
                {block.engine === 'chatterbox_turbo'
                  ? 'Supports English lines with [laugh], [sigh], and [cough].'
                  : 'Best for 10 languages with warm, natural narration.'}
              </p>
            </div>
          )}

          {/* Language (only when voice supports multiple languages) */}
          {!spec.englishOnly && (
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-(--color-text-secondary) block">
                Language
              </span>
              <CustomSelect
                value={block.language}
                onChange={(value) => updateBlock(block.id, { language: value })}
                options={languageOptions}
                size="sm"
              />
            </div>
          )}

          {/* Mood / Direction (simple human control) */}
          {spec.capabilities.styleInstruction && (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-(--color-text-secondary)">
                Tone or Direction <span className="text-(--color-text-tertiary)">(optional)</span>
              </span>
              <input
                type="text"
                value={block.styleInstruction}
                onChange={(e) => updateBlock(block.id, { styleInstruction: e.target.value })}
                maxLength={240}
                placeholder="e.g. Warm, relaxed storytelling…"
                className="w-full rounded-xl border border-(--color-border) bg-(--color-surface-muted)/45 px-3 py-2 text-xs text-(--color-text) placeholder:text-(--color-text-tertiary) focus:border-(--color-system-blue) focus:outline-none"
              />
            </label>
          )}

          {spec.capabilities.emotionEnum.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-(--color-text-secondary) block">Mood</span>
              <CustomSelect
                value={block.emotion}
                onChange={(value) => updateBlock(block.id, { emotion: value })}
                options={MOOD_OPTIONS}
                size="sm"
              />
            </div>
          )}

          {/* Expressiveness (3 clean stops, no intimidating decimals) */}
          {spec.capabilities.exaggeration && (
            <div className="space-y-2">
              <span className="text-xs font-medium text-(--color-text-secondary) block">
                Expressiveness
              </span>
              <SegmentedPill
                ariaLabel="Expressiveness level"
                layoutId="expressiveness-pill"
                value={expressivenessValue}
                onChange={(level) =>
                  updateBlock(block.id, {
                    exaggeration: level === 'low' ? 0.3 : level === 'high' ? 0.85 : 0.55,
                  })
                }
                options={EXPRESSIVENESS_OPTIONS}
                fullWidth
              />
            </div>
          )}

          {/* Pacing (single clean readout) */}
          {spec.capabilities.speed && (
            <label className="block space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-(--color-text-secondary) font-medium">Pacing</span>
                <span className="font-mono-tabular text-(--color-text) font-medium">
                  {block.speed.toFixed(1)}×
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.1}
                value={block.speed}
                onChange={(e) => updateBlock(block.id, { speed: parseFloat(e.target.value) })}
                className="w-full h-1.5 cursor-pointer accent-(--color-system-blue)"
              />
            </label>
          )}
        </div>
      )}
    </aside>
  );
};
