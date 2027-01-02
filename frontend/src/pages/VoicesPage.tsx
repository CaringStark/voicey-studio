import React, { useMemo, useRef, useState } from 'react';
import { Flag, Heart, Mic, Pause, Play, Plus, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import {
  getPublicVoiceTier,
  type PresetSpeakerOption,
} from '../../../shared';
import { ReportAudioModal } from '../components/audio/ReportAudioModal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { ConsentModal } from '../components/voice/ConsentModal';
import { PresetSwipeDeck } from '../components/voice/PresetSwipeDeck';
import { SegmentedPill } from '../components/web/SegmentedPill';
import { useIsLocalEngine } from '../stores/useRuntimeStore';
import { useSingleAudioPreview } from '../hooks/useSingleAudioPreview';
import { apiService } from '../services/api';
import { useAppStore } from '../stores/useAppStore';
import { useToastStore } from '../stores/useToastStore';
import { useWorkspaceStore } from '../stores/useWorkspaceStore';
import type { VoiceProfile } from '../types';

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

const VoiceCard: React.FC<{
  voice: VoiceProfile;
  isActive: boolean;
  isLocalEngine: boolean;
  onSelect: () => void;
  onDelete?: () => void;
  onReport?: () => void;
}> = ({ voice, isActive, isLocalEngine, onSelect, onDelete, onReport }) => {
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const audioSrc = voice.audio_url || apiService.getVoiceAudioUrl(voice.id);
  const previewAvailable = voice.preview_available !== false;

  const togglePreview = () => {
    if (!audioRef.current) return;
    if (previewPlaying) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setPreviewPlaying(false);
    } else {
      void audioRef.current
        .play()
        .then(() => setPreviewPlaying(true))
        .catch(() => setPreviewPlaying(false));
    }
  };

  return (
    <article
      className={[
        'rounded-[20px] p-5 flex flex-col justify-between gap-4 transition-all voicey-hover-lift',
        isActive ? 'voicey-glass-featured' : 'voicey-glass-card',
      ].join(' ')}
    >
      <audio
        ref={audioRef}
        src={audioSrc}
        onEnded={() => setPreviewPlaying(false)}
        onError={() => setPreviewPlaying(false)}
        preload="none"
      />

      <div className="space-y-3">
        <div className="flex items-start gap-3">
          <div
            className={[
              'w-11 h-11 rounded-full flex items-center justify-center text-xs font-semibold shrink-0',
              isActive
                ? 'bg-(--color-system-blue) text-white'
                : 'bg-(--color-primary-soft) border border-(--color-system-blue)/30 text-(--color-system-blue)',
            ].join(' ')}
          >
            {getInitials(voice.name)}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-(--color-text) truncate" title={voice.name}>
                {voice.name}
              </h4>
              {isActive && (
                <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-(--color-system-blue)/20 border border-(--color-system-blue)/35 text-(--color-system-blue)">
                  Active
                </span>
              )}
            </div>
            <p className="font-mono-tabular text-xs text-(--color-text-secondary) mt-0.5">
              {voice.language} · {voice.duration_seconds.toFixed(1)}s sample
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="voicey-glass-pill inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full text-(--color-text-secondary)">
            <Mic className="w-3 h-3 text-(--color-system-blue)" />
            <span>{voice.is_preset ? 'Studio Preset' : 'Cloned Voice'}</span>
          </span>
          {voice.consent_acknowledged && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-(--color-success-soft) text-(--color-success)">
              <ShieldCheck className="w-3 h-3" />
              <span>Verified Consent</span>
            </span>
          )}
          {!isLocalEngine && !voice.is_preset && (
            <span className="text-[10px] font-medium px-2.5 py-0.5 rounded-full bg-(--color-primary-soft) text-(--color-system-blue)">
              Natural &amp; Expressive
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 pt-3 border-t border-(--color-border)/50">
        <button
          type="button"
          onClick={onSelect}
          className={[
            'flex-1 py-2 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer voicey-pressable voicey-focus-ring',
            isActive
              ? 'voicey-btn-accent'
              : 'voicey-glass-pill text-(--color-text) hover:opacity-90',
          ].join(' ')}
        >
          {isActive ? 'Selected in Studio' : 'Use Voice'}
        </button>

        <button
          type="button"
          onClick={togglePreview}
          disabled={!previewAvailable}
          aria-label={previewPlaying ? 'Stop preview' : 'Preview voice'}
          className={[
            'w-9 h-9 rounded-full flex items-center justify-center transition-all shrink-0 cursor-pointer disabled:opacity-40',
            previewPlaying
              ? 'bg-(--color-system-blue) text-white'
              : 'voicey-glass-pill text-(--color-text-secondary) hover:text-(--color-text)',
          ].join(' ')}
        >
          {previewPlaying ? (
            <Pause className="w-3.5 h-3.5" />
          ) : (
            <Play className="w-3.5 h-3.5 ml-0.5 fill-current" />
          )}
        </button>

        {!voice.is_preset && onReport && (
          <button
            type="button"
            onClick={onReport}
            aria-label="Report voice"
            title="Report cloned voice issue"
            className="voicey-glass-pill w-9 h-9 rounded-full flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-warning) transition-colors shrink-0 cursor-pointer"
          >
            <Flag className="w-3.5 h-3.5" />
          </button>
        )}

        {!voice.is_preset && onDelete && (
          <button
            type="button"
            onClick={onDelete}
            aria-label="Delete voice"
            title="Delete cloned voice profile"
            className="voicey-glass-pill w-9 h-9 rounded-full flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-danger) transition-colors shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </article>
  );
};

export const VoicesPage: React.FC = () => {
  const isLocalEngine = useIsLocalEngine();
  const {
    voices,
    selectedVoiceId,
    setSelectedVoiceId,
    deleteVoice,
    allPresetSpeakers,
    selectedPresetSpeaker,
    setSelectedPresetSpeaker,
    setSynthesisMode,
    setActiveTab,
  } = useAppStore();
  const { showToast } = useToastStore();
  const { playingId: playingPresetId, toggle: togglePresetAudio } = useSingleAudioPreview();
  const { favoriteVoiceKeys, toggleFavoriteVoice } = useWorkspaceStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [moodFilter, setMoodFilter] = useState<string>('All');
  const [languageFilter, setLanguageFilter] = useState<string>('all');

  const MOOD_FILTERS = ['All', 'Warm', 'Podcast', 'Dramatic', 'Whisper', 'Deep', 'Upbeat', 'Calm'];

  const moodFilteredPresets = useMemo(
    () =>
      moodFilter === 'All'
        ? allPresetSpeakers
        : allPresetSpeakers.filter((preset) => {
            const m = moodFilter.toLowerCase();
            return (
              preset.description.toLowerCase().includes(m) ||
              (preset.tags ?? []).some((t) => t.toLowerCase().includes(m))
            );
          }),
    [allPresetSpeakers, moodFilter]
  );

  const languageOptions = useMemo(() => {
    const languages = Array.from(
      new Set(moodFilteredPresets.map((preset) => preset.defaultLanguage).filter(Boolean))
    );
    return [
      { value: 'all', label: 'All languages' },
      ...languages.map((language) => ({ value: language, label: language })),
    ];
  }, [moodFilteredPresets]);

  const filteredPresetSpeakers = useMemo(
    () =>
      languageFilter === 'all'
        ? moodFilteredPresets
        : moodFilteredPresets.filter((preset) => preset.defaultLanguage === languageFilter),
    [moodFilteredPresets, languageFilter]
  );

  const handleUsePreset = (preset: PresetSpeakerOption) => {
    setSelectedPresetSpeaker(preset.id);
    setSynthesisMode('custom_voice');
    const ws = useWorkspaceStore.getState();
    const targetBlockId = ws.selectedBlockId || ws.blocks[0]?.id;
    if (targetBlockId) {
      ws.assignVoiceToBlock(targetBlockId, {
        voiceMode: 'custom_voice',
        engine: preset.engine,
        speakerId: preset.id,
        voiceName: preset.name,
        defaultLanguage: preset.defaultLanguage,
      });
    }
    ws.setStudioTab('workspace');
    setActiveTab('generate');
  };

  const openCloneFlow = () => {
    if (isLocalEngine) setIsModalOpen(true);
    else setActiveTab('voice_clone');
  };

  const handleTogglePresetPreview = (preset: { id: string; name: string; previewUrl?: string }) => {
    if (!preset.previewUrl) return;
    togglePresetAudio(preset.id, preset.previewUrl, () => {
      showToast({
        type: 'info',
        title: 'Preview Not Found',
        message: `Audio preview for ${preset.name} is not bundled yet.`,
      });
    });
  };
  const [pendingDeleteVoice, setPendingDeleteVoice] = useState<VoiceProfile | null>(null);
  const [isDeletingVoice, setIsDeletingVoice] = useState(false);
  const [pendingReportVoice, setPendingReportVoice] = useState<VoiceProfile | null>(null);

  const handleConfirmDeleteVoice = async () => {
    if (!pendingDeleteVoice) return;
    setIsDeletingVoice(true);
    try {
      await deleteVoice(pendingDeleteVoice.id);
      showToast({
        type: 'success',
        title: 'Voice Profile Deleted',
        message: `Removed "${pendingDeleteVoice.name}".`,
      });
      setPendingDeleteVoice(null);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not delete voice',
        message: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setIsDeletingVoice(false);
    }
  };

  return (
    <div className="w-full px-4 sm:px-8 py-5 sm:py-8 max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-(--color-border)/50">
        <div>
          <h3 className="text-[20px] font-semibold tracking-tight text-(--color-text)">
            Voice Library
          </h3>
          <p className="text-xs sm:text-sm text-(--color-text-secondary) mt-0.5">
            {voices.length} cloned profile{voices.length !== 1 ? 's' : ''}
            {!isLocalEngine ? ` · ${allPresetSpeakers.length} studio voices` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={openCloneFlow}
          className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-4 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Clone Voice</span>
        </button>
      </div>

      {/* Cloned Voices Grid */}
      {voices.length === 0 ? (
        <div className="voicey-glass-card rounded-[22px] border border-dashed border-(--color-border-strong) px-6 py-10 text-center space-y-2">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-(--color-primary-soft) text-(--color-system-blue)">
            <Mic className="h-5 w-5" />
          </span>
          <p className="text-sm font-semibold text-(--color-text)">No cloned voices yet</p>
          <p className="mx-auto max-w-sm text-xs leading-relaxed text-(--color-text-secondary)">
            Upload or record 3–30 seconds of clear speech to create your first private voice profile.
          </p>
          <button
            type="button"
            onClick={openCloneFlow}
            className="voicey-btn-accent voicey-pressable voicey-focus-ring mt-1 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Clone your first voice</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {voices.map((v) => (
            <VoiceCard
              key={v.id}
              voice={v}
              isActive={selectedVoiceId === v.id}
              isLocalEngine={isLocalEngine}
              onSelect={() => {
                setSelectedVoiceId(v.id);
                setSynthesisMode('voice_clone');
                if (!isLocalEngine) {
                  const ws = useWorkspaceStore.getState();
                  const targetBlockId = ws.selectedBlockId || ws.blocks[0]?.id;
                  if (targetBlockId) {
                    ws.assignVoiceToBlock(targetBlockId, {
                      voiceMode: 'voice_clone',
                      engine: 'qwen3_tts',
                      speakerId: v.id,
                      voiceName: v.name,
                      defaultLanguage: v.language,
                    });
                  }
                  ws.setStudioTab('workspace');
                }
                setActiveTab('generate');
              }}
              onDelete={() => setPendingDeleteVoice(v)}
              onReport={!isLocalEngine ? () => setPendingReportVoice(v) : undefined}
            />
          ))}

          {/* Add Voice Card */}
          <button
            type="button"
            onClick={openCloneFlow}
            className="voicey-glass-inner rounded-[20px] border border-dashed border-(--color-border-strong) hover:border-(--color-system-blue) p-6 flex flex-col items-center justify-center text-center gap-3 transition-all group min-h-43.75 cursor-pointer voicey-focus-ring"
          >
            <div className="w-10 h-10 rounded-full voicey-glass-pill flex items-center justify-center text-(--color-system-blue) group-hover:scale-105 transition-transform">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-semibold text-(--color-text)">Clone a New Voice</div>
              <p className="text-xs text-(--color-text-secondary) mt-1 max-w-55">
                Upload or record 3–30 seconds of speech with optional Whisper auto-transcribe.
              </p>
            </div>
          </button>
        </div>
      )}

      {/* Cloud Preset Speakers */}
      {!isLocalEngine && (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h4 className="text-sm font-semibold text-(--color-text)">
                Studio Voices
              </h4>
              <p className="text-xs text-(--color-text-secondary) mt-0.5">
                Pick any voice to start creating — filter by mood or language.
              </p>
            </div>

            {languageOptions.length > 2 && (
              <SegmentedPill
                ariaLabel="Filter preset speakers by language"
                layoutId="voices-language-pill"
                value={languageFilter}
                onChange={setLanguageFilter}
                options={languageOptions}
                className="max-w-full overflow-x-auto"
              />
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {MOOD_FILTERS.map((mood) => {
              const selected = moodFilter === mood;
              return (
                <button
                  key={mood}
                  type="button"
                  onClick={() => {
                    setMoodFilter(mood);
                    setLanguageFilter('all');
                  }}
                  className={[
                    'shrink-0 rounded-full px-3 py-1.5 text-[11px] font-medium transition-colors cursor-pointer',
                    selected
                      ? 'bg-(--color-system-blue) text-white'
                      : 'voicey-glass-pill text-(--color-text-secondary) hover:text-(--color-text)',
                  ].join(' ')}
                >
                  {mood}
                </button>
              );
            })}
          </div>

          {filteredPresetSpeakers.length === 0 ? (
            <div className="voicey-glass-inner rounded-[18px] px-4 py-8 text-center text-xs text-(--color-text-secondary)">
              No preset speakers use {languageFilter}.{' '}
              <button
                type="button"
                onClick={() => setLanguageFilter('all')}
                className="font-medium text-(--color-system-blue) hover:underline cursor-pointer"
              >
                Show all languages
              </button>
            </div>
          ) : (
            <>
              {/* Mobile Only: Overlaid In-Place Swipeable Card Stack */}
              <PresetSwipeDeck
                presets={filteredPresetSpeakers}
                selectedPresetId={selectedPresetSpeaker}
                playingPresetId={playingPresetId}
                onTogglePreview={handleTogglePresetPreview}
                onUsePreset={handleUsePreset}
              />

              {/* Desktop & Tablet: Clean Multi-Column Grid */}
              <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredPresetSpeakers.map((preset) => {
                  const active = selectedPresetSpeaker === preset.id;
                  const previewPlaying = playingPresetId === preset.id;
                  const tier = getPublicVoiceTier(preset.engine);
                  const favKey = `preset:${preset.engine}:${preset.id}`;
                  const isFav = favoriteVoiceKeys.includes(favKey);
                  return (
                    <div
                      key={favKey}
                      className={[
                        'rounded-2xl p-4 flex items-center justify-between gap-3 transition-all voicey-hover-lift',
                        active ? 'voicey-glass-featured' : 'voicey-glass-inner',
                      ].join(' ')}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-(--color-text) truncate">
                          {preset.name}
                        </div>
                        <div className="text-[11px] text-(--color-text-secondary) truncate mt-0.5">
                          {preset.description}
                        </div>
                        <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                          <span className="rounded-full bg-(--color-primary-soft) px-2 py-0.5 text-[10px] font-medium text-(--color-system-blue)">
                            {tier}
                          </span>
                          <span className="rounded-full bg-(--seg-track-bg) px-2 py-0.5 text-[10px] text-(--color-text-tertiary)">
                            {preset.defaultLanguage}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleFavoriteVoice(favKey)}
                          aria-label={isFav ? `Remove ${preset.name} from favorites` : `Favorite ${preset.name}`}
                          className="w-8 h-8 rounded-full flex items-center justify-center text-(--color-text-tertiary) hover:text-(--color-system-blue) cursor-pointer"
                        >
                          <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-(--color-system-blue) text-(--color-system-blue)' : ''}`} />
                        </button>
                        {preset.previewUrl && (
                          <button
                            type="button"
                            onClick={() => handleTogglePresetPreview(preset)}
                            aria-label={previewPlaying ? `Pause ${preset.name} preview` : `Preview ${preset.name}`}
                            title={`Preview ${preset.name}`}
                            className={[
                              'w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer',
                              previewPlaying
                                ? 'bg-(--color-system-blue) text-white'
                                : 'voicey-glass-pill text-(--color-text-secondary) hover:text-(--color-text)',
                            ].join(' ')}
                          >
                            {previewPlaying ? (
                              <Pause className="w-3 h-3" />
                            ) : (
                              <Play className="w-3 h-3 ml-0.5 fill-current" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleUsePreset(preset)}
                          className={[
                            'rounded-full px-3 py-1.5 text-[11px] font-semibold shrink-0 cursor-pointer voicey-pressable voicey-focus-ring',
                            active
                              ? 'voicey-btn-accent'
                              : 'voicey-glass-pill text-(--color-text)',
                          ].join(' ')}
                        >
                          Use
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}

      {/* Guidance */}
      <details className="voicey-glass-inner rounded-[18px] p-4 sm:p-5">
        <summary className="flex cursor-pointer items-center gap-2 text-xs sm:text-sm font-semibold text-(--color-text)">
          <Sparkles className="w-4 h-4 text-(--color-system-blue)" />
          <span>Tips for high-fidelity voice cloning</span>
        </summary>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-(--color-text-secondary) pt-3 leading-relaxed">
          <div>
            <strong className="text-(--color-text) block mb-0.5">Quiet room</strong>
            Record 5–12 seconds with minimal background noise, music, or room echo.
          </div>
          <div>
            <strong className="text-(--color-text) block mb-0.5">Natural delivery</strong>
            Speak at your normal pace. The neural acoustic encoder preserves timbre and rhythm.
          </div>
          <div>
            <strong className="text-(--color-text) block mb-0.5">Explicit consent</strong>
            Only upload recordings of yourself or speakers who granted permission.
          </div>
        </div>
      </details>

      <ConsentModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
      <ConfirmDialog
        isOpen={pendingDeleteVoice !== null}
        title={pendingDeleteVoice ? `Delete “${pendingDeleteVoice.name}”?` : 'Delete Voice Profile?'}
        description="This deletes the cloned voice profile and its reference audio sample permanently. This action cannot be undone."
        confirmLabel="Delete Voice"
        isConfirming={isDeletingVoice}
        onCancel={() => {
          if (!isDeletingVoice) setPendingDeleteVoice(null);
        }}
        onConfirm={handleConfirmDeleteVoice}
      />
      {!isLocalEngine && (
        <ReportAudioModal
          isOpen={pendingReportVoice !== null}
          targetVoiceId={pendingReportVoice?.id}
          itemLabel={pendingReportVoice?.name || ''}
          onClose={() => setPendingReportVoice(null)}
        />
      )}
    </div>
  );
};
