import React, { useMemo, useState } from 'react';
import { Heart, Mic, Pause, Play, Plus, Search, X } from 'lucide-react';
import {
  getEngineSpec,
  getPublicVoiceTier,
  type PresetSpeakerOption,
  type TtsEngineId,
} from '../../../../shared';
import { useSingleAudioPreview } from '../../hooks/useSingleAudioPreview';
import { apiService } from '../../services/api';
import { useAppStore } from '../../stores/useAppStore';
import { useWorkspaceStore, type VoiceSelectionPayload } from '../../stores/useWorkspaceStore';
import { SwipeableDialog } from '../common/SwipeableDialog';

const MOOD_FILTERS = [
  'All',
  'Warm',
  'Podcast',
  'Dramatic',
  'Whisper',
  'Deep',
  'Upbeat',
  'Calm',
  'Storyteller',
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

function tierPillClass(tier: 'Standard' | 'Expressive' | 'Pro'): string {
  if (tier === 'Pro') return 'bg-(--color-warning-soft) text-(--color-warning)';
  if (tier === 'Expressive') return 'bg-(--color-primary-soft) text-(--color-system-blue)';
  return 'bg-(--color-surface-muted) text-(--color-text-secondary)';
}

interface SelectVoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeVoiceMode: 'custom_voice' | 'voice_clone';
  activeSpeakerId: string;
  activeEngine: TtsEngineId;
  onSelect: (selection: VoiceSelectionPayload) => void;
}

export const SelectVoiceModal: React.FC<SelectVoiceModalProps> = ({
  isOpen,
  onClose,
  activeVoiceMode,
  activeSpeakerId,
  activeEngine,
  onSelect,
}) => {
  const { voices, allPresetSpeakers, setActiveTab } = useAppStore();
  const { favoriteVoiceKeys, toggleFavoriteVoice } = useWorkspaceStore();
  const { playingId, toggle: togglePreview, stop: stopPreview } = useSingleAudioPreview();

  const [tab, setTab] = useState<'explore' | 'my_voices' | 'favorites'>('explore');
  const [query, setQuery] = useState('');
  const [mood, setMood] = useState<string>('All');

  const trimmed = query.trim().toLowerCase();

  const matchesPreset = (preset: PresetSpeakerOption): boolean => {
    if (mood !== 'All') {
      const m = mood.toLowerCase();
      const hitTag = (preset.tags ?? []).some((t) => t.toLowerCase().includes(m));
      const hitDesc = preset.description.toLowerCase().includes(m);
      if (!hitTag && !hitDesc) return false;
    }
    if (!trimmed) return true;
    return (
      preset.name.toLowerCase().includes(trimmed) ||
      preset.description.toLowerCase().includes(trimmed) ||
      preset.defaultLanguage.toLowerCase().includes(trimmed) ||
      (preset.tags ?? []).some((t) => t.toLowerCase().includes(trimmed))
    );
  };

  const filteredPresets = useMemo(
    () => allPresetSpeakers.filter(matchesPreset),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allPresetSpeakers, query, mood]
  );

  const filteredClones = useMemo(() => {
    return voices.filter((v) => {
      if (!trimmed) return true;
      return (
        v.name.toLowerCase().includes(trimmed) ||
        v.language.toLowerCase().includes(trimmed)
      );
    });
  }, [voices, trimmed]);

  const favoritePresets = useMemo(
    () =>
      filteredPresets.filter((p) =>
        favoriteVoiceKeys.includes(`preset:${p.engine}:${p.id}`)
      ),
    [filteredPresets, favoriteVoiceKeys]
  );

  const favoriteClones = useMemo(
    () => filteredClones.filter((v) => favoriteVoiceKeys.includes(`clone:${v.id}`)),
    [filteredClones, favoriteVoiceKeys]
  );

  const handleClose = () => {
    stopPreview();
    onClose();
  };

  const handlePickPreset = (preset: PresetSpeakerOption) => {
    onSelect({
      voiceMode: 'custom_voice',
      engine: preset.engine,
      speakerId: preset.id,
      voiceName: preset.name,
      defaultLanguage: preset.defaultLanguage,
    });
    handleClose();
  };

  const handlePickClone = (voiceId: string, name: string, language: string) => {
    const keepEngine: TtsEngineId = getEngineSpec(activeEngine).capabilities.voiceClone
      ? activeEngine
      : 'qwen3_tts';
    onSelect({
      voiceMode: 'voice_clone',
      engine: keepEngine,
      speakerId: voiceId,
      voiceName: name,
      defaultLanguage: language,
    });
    handleClose();
  };

  const visiblePresets = tab === 'explore' ? filteredPresets : tab === 'favorites' ? favoritePresets : [];
  const visibleClones = tab === 'my_voices' ? filteredClones : tab === 'favorites' ? favoriteClones : [];

  return (
    <SwipeableDialog
      isOpen={isOpen}
      onClose={handleClose}
      maxWidthClass="max-w-3xl"
      panelClassName="voicey-dialog-surface rounded-t-[24px] sm:rounded-[24px] p-4 sm:p-6 h-[82dvh] sm:h-[78dvh] flex flex-col gap-3.5"
      ariaLabelledBy="select-voice-title"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 shrink-0">
        <h3 id="select-voice-title" className="text-base sm:text-lg font-semibold text-(--color-text)">
          Select Voice
        </h3>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close voice picker"
          className="w-8 h-8 rounded-full voicey-glass-pill flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs + Clone Shortcut */}
      <div className="flex items-center justify-between gap-2 border-b border-(--color-border)/50 pb-2.5 shrink-0">
        <div className="flex items-center gap-4 text-xs sm:text-sm">
          {[
            { id: 'explore' as const, label: 'Explore' },
            { id: 'my_voices' as const, label: 'My Voices' },
            { id: 'favorites' as const, label: 'Favorites' },
          ].map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={[
                  'pb-1 font-medium transition-colors cursor-pointer border-b-2 -mb-[11px]',
                  active
                    ? 'text-(--color-text) border-(--color-system-blue)'
                    : 'text-(--color-text-secondary) border-transparent hover:text-(--color-text)',
                ].join(' ')}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            handleClose();
            setActiveTab('voice_clone');
          }}
          className="voicey-glass-pill rounded-full px-3 py-1.5 text-[11px] font-medium text-(--color-system-blue) inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Clone a voice</span>
          <span className="sm:hidden">Clone</span>
        </button>
      </div>

      {/* Search & Mood Chips */}
      <div className="space-y-2.5 shrink-0">
        <div className="relative">
          <Search className="w-4 h-4 text-(--color-text-tertiary) absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search voices by name, mood, or language…"
            className="w-full rounded-full border border-(--color-border) bg-(--color-surface-muted)/55 pl-9 pr-4 py-2 text-xs sm:text-sm text-(--color-text) placeholder:text-(--color-text-tertiary) focus:border-(--color-system-blue) focus:outline-none"
          />
        </div>

        {tab === 'explore' && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {MOOD_FILTERS.map((item) => {
              const selected = mood === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setMood(item)}
                  className={[
                    'shrink-0 rounded-full px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                    selected
                      ? 'bg-(--color-system-blue) text-white'
                      : 'voicey-glass-pill text-(--color-text-secondary) hover:text-(--color-text)',
                  ].join(' ')}
                >
                  {item}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Scrollable Voice List */}
      <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5 pb-2">
        {visibleClones.map((voice) => {
          const favKey = `clone:${voice.id}`;
          const isFav = favoriteVoiceKeys.includes(favKey);
          const isSelected = activeVoiceMode === 'voice_clone' && activeSpeakerId === voice.id;
          const url = voice.audio_url || apiService.getVoiceAudioUrl(voice.id);
          const isPlaying = playingId === favKey;

          return (
            <div
              key={voice.id}
              className={[
                'rounded-2xl p-3 flex items-center justify-between gap-3 transition-colors',
                isSelected ? 'voicey-glass-featured' : 'voicey-glass-inner',
              ].join(' ')}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => togglePreview(favKey, url)}
                  aria-label={isPlaying ? `Pause ${voice.name}` : `Preview ${voice.name}`}
                  className="relative w-11 h-11 rounded-full bg-(--color-primary-soft) border border-(--color-system-blue)/30 flex items-center justify-center text-xs font-semibold text-(--color-system-blue) shrink-0 cursor-pointer"
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4 ml-0.5 fill-current" />
                  )}
                </button>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-(--color-text) truncate">
                    {voice.name}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                    <span className="inline-flex items-center gap-1 rounded-full bg-(--color-surface-muted) px-2 py-0.5 text-[10px] font-medium text-(--color-text-secondary)">
                      <Mic className="w-2.5 h-2.5 text-(--color-system-blue)" />
                      Cloned
                    </span>
                    <span className="rounded-full bg-(--color-surface-muted) px-2 py-0.5 text-[10px] text-(--color-text-tertiary)">
                      {voice.language}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleFavoriteVoice(favKey)}
                  aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-(--color-text-tertiary) hover:text-(--color-system-blue) cursor-pointer"
                >
                  <Heart className={`w-4 h-4 ${isFav ? 'fill-(--color-system-blue) text-(--color-system-blue)' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => handlePickClone(voice.id, voice.name, voice.language)}
                  className={[
                    'rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer',
                    isSelected ? 'voicey-btn-accent' : 'voicey-glass-pill text-(--color-text)',
                  ].join(' ')}
                >
                  {isSelected ? 'Active' : 'Use'}
                </button>
              </div>
            </div>
          );
        })}

        {visiblePresets.map((preset) => {
          const favKey = `preset:${preset.engine}:${preset.id}`;
          const isFav = favoriteVoiceKeys.includes(favKey);
          const isSelected =
            activeVoiceMode === 'custom_voice' &&
            activeEngine === preset.engine &&
            activeSpeakerId === preset.id;
          const isPlaying = playingId === favKey;
          const tier = getPublicVoiceTier(preset.engine);

          return (
            <div
              key={favKey}
              className={[
                'rounded-2xl p-3 flex items-center justify-between gap-3 transition-colors',
                isSelected ? 'voicey-glass-featured' : 'voicey-glass-inner',
              ].join(' ')}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {preset.previewUrl ? (
                  <button
                    type="button"
                    onClick={() => togglePreview(favKey, preset.previewUrl!)}
                    aria-label={isPlaying ? `Pause ${preset.name}` : `Preview ${preset.name}`}
                    className="w-11 h-11 rounded-full bg-(--color-primary-soft) border border-(--color-system-blue)/30 flex items-center justify-center text-(--color-system-blue) shrink-0 cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause className="w-4 h-4" />
                    ) : (
                      <Play className="w-4 h-4 ml-0.5 fill-current" />
                    )}
                  </button>
                ) : (
                  <div className="w-11 h-11 rounded-full bg-(--color-surface-muted) border border-(--color-border) flex items-center justify-center text-xs font-semibold text-(--color-text) shrink-0">
                    {getInitials(preset.name)}
                  </div>
                )}

                <div className="min-w-0">
                  <div className="text-sm font-semibold text-(--color-text) truncate">
                    {preset.name}
                  </div>
                  <p className="text-xs text-(--color-text-secondary) truncate">
                    {preset.description}
                  </p>
                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${tierPillClass(tier)}`}>
                      {tier}
                    </span>
                    <span className="rounded-full bg-(--color-surface-muted) px-2 py-0.5 text-[10px] text-(--color-text-tertiary)">
                      {preset.defaultLanguage}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleFavoriteVoice(favKey)}
                  aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-(--color-text-tertiary) hover:text-(--color-system-blue) cursor-pointer"
                >
                  <Heart className={`w-4 h-4 ${isFav ? 'fill-(--color-system-blue) text-(--color-system-blue)' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => handlePickPreset(preset)}
                  className={[
                    'rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer',
                    isSelected ? 'voicey-btn-accent' : 'voicey-glass-pill text-(--color-text)',
                  ].join(' ')}
                >
                  {isSelected ? 'Active' : 'Use'}
                </button>
              </div>
            </div>
          );
        })}

        {visiblePresets.length === 0 && visibleClones.length === 0 && (
          <div className="py-12 text-center space-y-2">
            <p className="text-sm font-medium text-(--color-text)">
              {tab === 'my_voices'
                ? 'No cloned voices yet'
                : tab === 'favorites'
                  ? 'No favorite voices yet'
                  : 'No voices match your search'}
            </p>
            <p className="text-xs text-(--color-text-secondary)">
              {tab === 'my_voices'
                ? 'Create a voice from a short clean audio clip.'
                : tab === 'favorites'
                  ? 'Tap the heart on any voice to save it here.'
                  : 'Try another mood or search term.'}
            </p>
            {tab === 'my_voices' && (
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  setActiveTab('voice_clone');
                }}
                className="voicey-btn-accent rounded-full px-4 py-2 text-xs font-semibold mt-2 cursor-pointer"
              >
                Clone a Voice
              </button>
            )}
          </div>
        )}
      </div>
    </SwipeableDialog>
  );
};
