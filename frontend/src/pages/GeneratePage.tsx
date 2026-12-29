import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Loader2,
  Pause,
  Play,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  MAX_CLOUD_TTS_CHARS,
  SUPPORTED_LANGUAGES,
  type TtsMode,
} from '../../../shared';
import { ReportAudioModal } from '../components/audio/ReportAudioModal';
import { TransportPlayerDock } from '../components/audio/TransportPlayerDock';
import { CustomSelect, type SelectOption } from '../components/common/CustomSelect';
import { FloatingMenuPortal } from '../components/common/FloatingMenuPortal';
import { ConsentModal } from '../components/voice/ConsentModal';
import { useIsLocalEngine } from '../stores/useRuntimeStore';
import { useSingleAudioPreview } from '../hooks/useSingleAudioPreview';
import { apiService } from '../services/api';
import { useAppStore } from '../stores/useAppStore';
import { useAuthStore } from '../stores/useAuthStore';
import { useBillingStore } from '../stores/useBillingStore';
import { useToastStore } from '../stores/useToastStore';

const LANGUAGE_OPTIONS: SelectOption[] = [...SUPPORTED_LANGUAGES];
const WPM = 130;
const SAMPLE_TEXT =
  'Hello, and welcome to Voicey. Direct natural speech across languages in just a few taps.';

const VocalIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    className={`${className} fill-none stroke-current stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round]`}
    aria-hidden="true"
  >
    <path d="M4 10v4" />
    <path d="M8 7v10" />
    <path d="M12 4v16" />
    <path d="M16 7v10" />
    <path d="M20 10v4" />
  </svg>
);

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

const MODE_TABS: { id: TtsMode; label: string; shortLabel: string }[] = [
  { id: 'voice_clone', label: 'Voice Clone', shortLabel: 'Clone' },
  { id: 'custom_voice', label: 'Preset Voices', shortLabel: 'Presets' },
  { id: 'voice_design', label: 'Voice Design', shortLabel: 'Design' },
];

export const GeneratePage: React.FC = () => {
  const isLocalEngine = useIsLocalEngine();
  const {
    voices,
    selectedVoiceId,
    setSelectedVoiceId,
    synthesisMode,
    setSynthesisMode,
    presetSpeakers,
    selectedPresetSpeaker,
    setSelectedPresetSpeaker,
    isGenerating,
    generationStatusLabel,
    currentResult,
    synthesizeText,
    lastError,
    clearError,
  } = useAppStore();
  const { user } = useAuthStore();
  const openTopUp = useBillingStore((s) => s.openTopUp);
  const { showToast } = useToastStore();

  const [text, setText] = useState(() => localStorage.getItem('voicey_draft_text') ?? '');
  const [language, setLanguage] = useState('English');
  const [styleInstruction, setStyleInstruction] = useState('');
  const [voiceDescription, setVoiceDescription] = useState('');
  const [temperature, setTemperature] = useState(0.7);
  const [speed, setSpeed] = useState(1.0);
  const [isConsentModalOpen, setIsConsentModalOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ jobId: string; label: string } | null>(null);

  const [pickerOpen, setPickerOpen] = useState(false);
  const { playingId: previewPlayingId, toggle: togglePreviewAudio, stop: stopPreviewAudio } =
    useSingleAudioPreview();
  const pickerCardRef = useRef<HTMLElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const cancelAutoScrollRef = useRef<(() => void) | null>(null);

  const scrollToGeneratedPlayer = () => {
    if (typeof window === 'undefined' || !window.matchMedia('(max-width: 767px)').matches) {
      return;
    }

    cancelAutoScrollRef.current?.();

    const wasTextareaFocused = document.activeElement === textareaRef.current;
    if (wasTextareaFocused) {
      textareaRef.current?.blur();
    }

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let delayTimerId: number | null = null;
    let rafId: number | null = null;
    let cleanupListeners: (() => void) | null = null;

    const cancel = () => {
      if (delayTimerId !== null) {
        window.clearTimeout(delayTimerId);
        delayTimerId = null;
      }
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      cleanupListeners?.();
      cleanupListeners = null;
      if (cancelAutoScrollRef.current === cancel) {
        cancelAutoScrollRef.current = null;
      }
    };
    cancelAutoScrollRef.current = cancel;

    const computeTargets = (
      scroller: HTMLElement,
      playerEl: HTMLElement,
      lockDirection?: 'up' | 'down',
    ) => {
      const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      const scrollerRect = scroller.getBoundingClientRect();
      const playerRect = playerEl.getBoundingClientRect();
      const paddingBottom = parseFloat(window.getComputedStyle(scroller).paddingBottom) || 84;
      const safeBottomEdge = scrollerRect.bottom - paddingBottom - 12;
      const safeTopEdge = scrollerRect.top + 12;

      const bottomAlignedTop = scroller.scrollTop + (playerRect.bottom - safeBottomEdge);
      const topAlignedTop = scroller.scrollTop + (playerRect.top - safeTopEdge);
      const direction = lockDirection ?? (playerRect.top < safeTopEdge ? 'up' : 'down');
      const targetTop =
        direction === 'up'
          ? Math.min(maxScroll, Math.max(0, topAlignedTop))
          : Math.min(maxScroll, Math.max(0, Math.min(bottomAlignedTop, topAlignedTop)));

      return {
        isAlreadyVisible: playerRect.bottom <= safeBottomEdge && playerRect.top >= safeTopEdge,
        direction,
        targetTop,
      };
    };

    const startScroll = () => {
      const playerEl = playerContainerRef.current;
      if (!playerEl) {
        cancel();
        return;
      }

      const scroller = playerEl.closest('main');
      if (!scroller) {
        playerEl.scrollIntoView({
          behavior: prefersReduced ? 'auto' : 'smooth',
          block: 'end',
        });
        cancel();
        return;
      }

      const initial = computeTargets(scroller, playerEl);
      if (initial.isAlreadyVisible || Math.abs(initial.targetTop - scroller.scrollTop) < 2) {
        cancel();
        return;
      }

      if (prefersReduced) {
        scroller.scrollTop = initial.targetTop;
        cancel();
        return;
      }

      const startTop = scroller.scrollTop;
      const prevInlineScrollBehavior = scroller.style.scrollBehavior;
      scroller.style.scrollBehavior = 'auto';

      const abortOnUserInput = () => {
        cancel();
      };
      scroller.addEventListener('touchstart', abortOnUserInput, { passive: true, once: true });
      scroller.addEventListener('wheel', abortOnUserInput, { passive: true, once: true });
      scroller.addEventListener('pointerdown', abortOnUserInput, { passive: true, once: true });
      cleanupListeners = () => {
        scroller.removeEventListener('touchstart', abortOnUserInput);
        scroller.removeEventListener('wheel', abortOnUserInput);
        scroller.removeEventListener('pointerdown', abortOnUserInput);
        scroller.style.scrollBehavior = prevInlineScrollBehavior;
      };

      const durationMs = 460;
      const startTime = performance.now();

      const step = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        const { targetTop: liveTarget } = computeTargets(scroller, playerEl, initial.direction);

        scroller.scrollTop = startTop + (liveTarget - startTop) * eased;

        if (progress < 1) {
          rafId = window.requestAnimationFrame(step);
        } else {
          scroller.scrollTop = liveTarget;
          cancel();
        }
      };

      rafId = window.requestAnimationFrame(step);
    };

    const settleDelayMs = prefersReduced ? 0 : wasTextareaFocused ? 180 : 60;
    if (settleDelayMs === 0) {
      rafId = window.requestAnimationFrame(startScroll);
    } else {
      delayTimerId = window.setTimeout(() => {
        delayTimerId = null;
        rafId = window.requestAnimationFrame(startScroll);
      }, settleDelayMs);
    }
  };

  useEffect(() => {
    return () => {
      cancelAutoScrollRef.current?.();
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('voicey_draft_text', text);
  }, [text]);

  const effectiveMode: TtsMode = isLocalEngine ? 'voice_clone' : synthesisMode;
  const activeClonedVoice = voices.find((v) => v.id === selectedVoiceId) ?? voices[0];
  const activePreset =
    presetSpeakers.find((p) => p.id === selectedPresetSpeaker) ?? presetSpeakers[0]!;

  const previewUrl = activeClonedVoice
    ? activeClonedVoice.audio_url || apiService.getVoiceAudioUrl(activeClonedVoice.id)
    : undefined;

  const isPresetPreviewPlaying = previewPlayingId === `preset:${activePreset.id}`;
  const isClonedPreviewPlaying =
    Boolean(activeClonedVoice) && previewPlayingId === `voice:${activeClonedVoice?.id}`;

  const togglePresetPreview = () => {
    if (!activePreset.previewUrl) return;
    togglePreviewAudio(`preset:${activePreset.id}`, activePreset.previewUrl, () => {
      showToast({
        type: 'info',
        title: 'Preview Not Found',
        message: `Audio preview for ${activePreset.name} is not bundled yet.`,
      });
    });
  };

  const toggleVoicePreview = () => {
    if (!activeClonedVoice || !previewUrl) return;
    togglePreviewAudio(`voice:${activeClonedVoice.id}`, previewUrl);
  };

  const trimmedText = text.trim();
  const charCount = text.length;
  const trimmedCharCount = trimmedText.length;
  const wordCount = trimmedText ? trimmedText.split(/\s+/).length : 0;
  const estSeconds = Math.max(wordCount > 0 ? 1 : 0, Math.round((wordCount / WPM) * 60));
  const estLabel =
    estSeconds < 60 ? `~${estSeconds}s audio` : `~${Math.round(estSeconds / 60)}m audio`;

  const cloudOverLimit = !isLocalEngine && trimmedCharCount > MAX_CLOUD_TTS_CHARS;
  const cloudInsufficientCredits =
    !isLocalEngine && user ? trimmedCharCount > user.character_balance : false;
  const cloudUnverified = !isLocalEngine && user ? !user.email_verified : false;
  const missingVoiceTarget =
    (effectiveMode === 'voice_clone' && !activeClonedVoice) ||
    (effectiveMode === 'voice_design' && voiceDescription.trim().length < 10);

  const canGenerate =
    trimmedCharCount > 0 &&
    !isGenerating &&
    !cloudOverLimit &&
    !cloudInsufficientCredits &&
    !cloudUnverified &&
    !missingVoiceTarget;

  const handleGenerate = async (overrideSeed?: number, overrideText?: string) => {
    const target = (overrideText ?? text).trim();
    if (!target || isGenerating) return;

    const seed = overrideSeed ?? Math.floor(Math.random() * 1_000_000);
    await synthesizeText({
      text: target,
      mode: effectiveMode,
      speaker: activePreset.id,
      voiceDescription: voiceDescription.trim(),
      styleInstruction: styleInstruction.trim(),
      speed,
      temperature,
      seed,
      language,
    });

    const state = useAppStore.getState();
    if (!state.lastError && state.currentResult) {
      showToast({
        type: 'success',
        title: 'Speech generated',
        message: `${state.currentResult.metrics.audio_duration_sec.toFixed(1)}s · ready to play`,
      });
      if (localStorage.getItem('voicey_auto_clear_composer') === 'true') {
        setText('');
        localStorage.removeItem('voicey_draft_text');
      }

      scrollToGeneratedPlayer();
    }
  };

  return (
    <>
      <div className="min-h-full flex flex-col justify-between gap-5 px-3 sm:px-7 py-5 sm:py-7 max-w-5xl mx-auto w-full">
        <div className="space-y-5">
          {/* Sliding Segmented Mode Capsule */}
          <div className="relative z-20 flex items-center justify-center">
            {isLocalEngine ? (
              <div className="voicey-glass-pill rounded-full p-1 inline-flex items-center gap-1">
                <span className="voicey-segment-active rounded-full px-5 py-1.5 text-[13px] font-medium text-(--color-text)">
                  Voice Clone
                </span>
              </div>
            ) : (
              <div
                data-tour="mode-tabs"
                role="tablist"
                aria-label="Synthesis Mode"
                className="voicey-glass-pill rounded-full p-1 inline-flex items-center gap-1 w-full max-w-md sm:w-auto"
              >
                {MODE_TABS.map((tab) => {
                  const selected = synthesisMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => {
                        stopPreviewAudio();
                        setSynthesisMode(tab.id);
                        setPickerOpen(false);
                      }}
                      className={[
                        'relative flex-1 sm:flex-none rounded-full px-4 sm:px-5 py-1.5 text-[13px] font-medium transition-colors cursor-pointer',
                        selected
                          ? 'text-(--color-text)'
                          : 'text-(--color-text-secondary) hover:text-(--color-text)',
                      ].join(' ')}
                    >
                      {selected && (
                        <m.span
                          layoutId="generate-mode-pill"
                          transition={{ type: 'spring', bounce: 0, duration: 0.22 }}
                          className="absolute inset-0 rounded-full voicey-segment-active"
                        />
                      )}
                      <span className="relative z-10 hidden sm:inline">{tab.label}</span>
                      <span className="relative z-10 sm:hidden">{tab.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Error Banner */}
          <AnimatePresence initial={false}>
            {lastError && (
              <m.div
                key="synth-error"
                role="alert"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                className="voicey-glass-inner rounded-2xl p-4 border border-(--color-danger)/40 bg-(--color-danger-soft) flex items-start gap-3 text-xs"
              >
                <AlertCircle className="w-4 h-4 text-(--color-danger) shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0 space-y-1">
                  <p className="font-semibold text-(--color-danger)">Synthesis Error</p>
                  <p className="text-(--color-text) wrap-break-word">{lastError}</p>
                </div>
                <button
                  type="button"
                  onClick={clearError}
                  aria-label="Dismiss error"
                  className="text-(--color-danger) hover:opacity-75 p-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </m.div>
            )}
          </AnimatePresence>

          {/* Voice / Language / Direction Glass Configuration Row */}
          <section
            aria-label="Voice Configuration"
            className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch"
          >
            {/* Card 1: Voice Profile / Preset / Design Prompt */}
            <article
              ref={pickerCardRef}
              data-tour="voice-card"
              className="md:col-span-5 voicey-glass-inner rounded-[18px] p-4 flex flex-col justify-between gap-3 relative"
            >
              {effectiveMode === 'voice_design' ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-(--color-text-secondary)">
                      Voice Design Description
                    </span>
                    <span className="font-mono-tabular text-[11px] text-(--color-system-blue)">
                      {voiceDescription.trim().length}/400
                    </span>
                  </div>
                  <input
                    type="text"
                    value={voiceDescription}
                    onChange={(e) => setVoiceDescription(e.target.value)}
                    maxLength={400}
                    placeholder="e.g. Crisp late-night documentary host, warm baritone…"
                    className="w-full rounded-xl border border-(--color-border) bg-(--color-surface-muted)/45 px-3 py-2 text-xs text-(--color-text) placeholder:text-(--color-text-tertiary) focus:border-(--color-system-blue) focus:outline-none"
                  />
                </>
              ) : effectiveMode === 'custom_voice' ? (
                <div className="flex flex-col justify-between gap-3 h-full">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-(--color-text-secondary)">
                      Preset Speaker
                    </span>
                    <span className="text-[11px] font-medium text-(--color-system-blue)">
                      Included · 9 Voices
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setPickerOpen((o) => !o)}
                      aria-expanded={pickerOpen}
                      className="flex-1 flex items-center justify-between gap-3 min-w-0 text-left cursor-pointer group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-(--color-primary-soft) border border-(--color-system-blue)/35 flex items-center justify-center text-xs font-semibold text-(--color-system-blue) shrink-0">
                          {getInitials(activePreset.name)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-(--color-text) truncate">
                            {activePreset.name}
                          </div>
                          <div className="text-[11px] text-(--color-text-secondary) truncate">
                            {activePreset.description}
                          </div>
                        </div>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-(--color-text-secondary) shrink-0 transition-transform ${
                          pickerOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {activePreset.previewUrl && (
                      <button
                        type="button"
                        onClick={togglePresetPreview}
                        aria-label={
                          isPresetPreviewPlaying ? 'Pause preset preview' : 'Play preset preview'
                        }
                        className={[
                          'w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer',
                          isPresetPreviewPlaying
                            ? 'bg-(--color-system-blue) text-white'
                            : 'voicey-glass-pill text-(--color-text)',
                        ].join(' ')}
                      >
                        {isPresetPreviewPlaying ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5 ml-0.5 fill-current" />
                        )}
                      </button>
                    )}
                  </div>

                  <FloatingMenuPortal
                    open={pickerOpen}
                    anchorRef={pickerCardRef}
                    onClose={() => setPickerOpen(false)}
                    matchTriggerWidth
                    minWidth={240}
                    maxWidth={400}
                  >
                    <div className="space-y-0.5">
                      {presetSpeakers.map((preset) => {
                        const isSelected = preset.id === activePreset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              stopPreviewAudio();
                              setSelectedPresetSpeaker(preset.id);
                              setPickerOpen(false);
                            }}
                            className={[
                              'w-full rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer',
                              isSelected
                                ? 'voicey-segment-active text-(--color-text)'
                                : 'text-(--color-text-secondary) hover:bg-(--color-surface-muted)/50 hover:text-(--color-text)',
                            ].join(' ')}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-(--color-text)">
                                {preset.name}
                              </div>
                              <div className="text-[11px] text-(--color-text-secondary) truncate">
                                {preset.description}
                              </div>
                            </div>
                            {isSelected && (
                              <Check className="w-3.5 h-3.5 text-(--color-system-blue) shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </FloatingMenuPortal>
                </div>
              ) : (
                <div className="flex flex-col justify-between gap-3 h-full">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-(--color-text-secondary)">
                      Cloned Voice Profile
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsConsentModalOpen(true)}
                      className="text-[11px] font-medium text-(--color-system-blue) hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Clone New</span>
                    </button>
                  </div>

                  {activeClonedVoice ? (
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setPickerOpen((o) => !o)}
                        aria-expanded={pickerOpen}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="w-10 h-10 rounded-full bg-(--color-primary-soft) border border-(--color-system-blue)/35 flex items-center justify-center text-xs font-semibold text-(--color-system-blue) shrink-0">
                          {getInitials(activeClonedVoice.name)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-(--color-text) truncate">
                            {activeClonedVoice.name}
                          </div>
                          <div className="text-[11px] text-(--color-text-secondary) truncate">
                            {activeClonedVoice.language} ·{' '}
                            {activeClonedVoice.duration_seconds.toFixed(1)}s sample
                          </div>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-(--color-text-secondary) shrink-0 transition-transform ${
                            pickerOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={toggleVoicePreview}
                        aria-label={isClonedPreviewPlaying ? 'Pause voice preview' : 'Play voice preview'}
                        className={[
                          'w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer',
                          isClonedPreviewPlaying
                            ? 'bg-(--color-system-blue) text-white'
                            : 'voicey-glass-pill text-(--color-text)',
                        ].join(' ')}
                      >
                        {isClonedPreviewPlaying ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5 ml-0.5 fill-current" />
                        )}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsConsentModalOpen(true)}
                      className="voicey-glass-pill rounded-xl px-3.5 py-2 text-xs font-medium text-(--color-system-blue) inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Upload or Record Your First Voice</span>
                    </button>
                  )}

                  <FloatingMenuPortal
                    open={pickerOpen && voices.length > 0}
                    anchorRef={pickerCardRef}
                    onClose={() => setPickerOpen(false)}
                    matchTriggerWidth
                    minWidth={240}
                    maxWidth={400}
                  >
                    <div className="space-y-0.5">
                      {voices.map((v) => {
                        const selected = v.id === activeClonedVoice?.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => {
                              stopPreviewAudio();
                              setSelectedVoiceId(v.id);
                              setPickerOpen(false);
                            }}
                            className={[
                              'w-full rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer',
                              selected
                                ? 'voicey-segment-active text-(--color-text)'
                                : 'text-(--color-text-secondary) hover:bg-(--color-surface-muted)/50',
                            ].join(' ')}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-(--color-text) truncate">
                                {v.name}
                              </div>
                              <div className="text-[11px] text-(--color-text-secondary)">
                                {v.language} · {v.duration_seconds.toFixed(1)}s
                              </div>
                            </div>
                            {selected && (
                              <Check className="w-3.5 h-3.5 text-(--color-system-blue) shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </FloatingMenuPortal>
                </div>
              )}
            </article>

            {/* Card 2: Language Selector */}
            <article className="md:col-span-3 voicey-glass-inner rounded-[18px] p-4 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-(--color-text-secondary)">
                  Language
                </span>
                <span className="font-mono-tabular text-[11px] text-(--color-text-tertiary)">
                  {SUPPORTED_LANGUAGES.length} langs
                </span>
              </div>
              <CustomSelect
                value={language}
                onChange={setLanguage}
                options={LANGUAGE_OPTIONS}
                size="sm"
              />
            </article>

            {/* Card 3: Style Direction (Cloud) OR Sampling Parameters (Local GPU) */}
            <article className="relative z-10 md:col-span-4 voicey-glass-inner rounded-[18px] p-4 flex flex-col justify-between gap-3">
              {isLocalEngine ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-(--color-text-secondary) inline-flex items-center gap-1.5">
                      <SlidersHorizontal className="w-3 h-3 text-(--color-system-blue)" />
                      <span>Delivery Controls</span>
                    </span>
                    <span className="font-mono-tabular text-[11px] text-(--color-text)">
                      Temp {temperature.toFixed(1)} · {speed.toFixed(1)}×
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 items-center">
                    <label className="block space-y-1">
                      <span className="text-[10px] text-(--color-text-tertiary) block">
                        Variation
                      </span>
                      <input
                        type="range"
                        min={0.1}
                        max={1.4}
                        step={0.1}
                        value={temperature}
                        onChange={(e) => setTemperature(parseFloat(e.target.value))}
                        className="w-full h-1.5 cursor-pointer"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[10px] text-(--color-text-tertiary) block">
                        Speed
                      </span>
                      <input
                        type="range"
                        min={0.7}
                        max={1.5}
                        step={0.1}
                        value={speed}
                        onChange={(e) => setSpeed(parseFloat(e.target.value))}
                        className="w-full h-1.5 cursor-pointer"
                      />
                    </label>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="style-direction-input"
                      className="text-[11px] font-medium text-(--color-text-secondary) inline-flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3 h-3 text-(--color-system-blue)" />
                      <span>Emotion &amp; Style Direction</span>
                    </label>
                    <span className="text-[11px] text-(--color-text-tertiary)">Optional</span>
                  </div>
                  <input
                    id="style-direction-input"
                    type="text"
                    value={styleInstruction}
                    onChange={(e) => setStyleInstruction(e.target.value)}
                    maxLength={240}
                    placeholder="e.g. Warm, calm documentary pacing…"
                    className="w-full rounded-xl border border-(--color-border) bg-(--color-surface-muted)/45 px-3 py-2 text-xs text-(--color-text) placeholder:text-(--color-text-tertiary) focus:border-(--color-system-blue) focus:outline-none"
                  />
                </>
              )}
            </article>
          </section>

          {/* Script Editor Glass Card */}
          <section
            aria-label="Script Editor"
            data-tour="script-editor"
            className="relative z-10 voicey-glass-card rounded-[22px] p-4 sm:p-6 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-(--color-text-secondary)">Script</span>
              {trimmedCharCount === 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setText(SAMPLE_TEXT);
                    window.requestAnimationFrame(() => textareaRef.current?.focus());
                  }}
                  className="text-[11px] font-medium text-(--color-system-blue) hover:underline cursor-pointer"
                >
                  Insert sample script
                </button>
              ) : (
                <span className="text-[11px] text-(--color-text-tertiary)">
                  Press Ctrl + Enter to generate
                </span>
              )}
            </div>

            <textarea
              id="tts-composer"
              ref={textareaRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && canGenerate) {
                  e.preventDefault();
                  void handleGenerate();
                }
              }}
              placeholder="Write or paste the script you want Voicey to speak…"
              rows={5}
              disabled={isGenerating}
              aria-label="Text to synthesize"
              className="w-full bg-transparent border-0 p-0 text-[15px] sm:text-base leading-relaxed text-(--color-text) placeholder:text-(--color-text-tertiary) focus:outline-none resize-y min-h-36 max-h-[45dvh] disabled:opacity-60"
            />

            <footer className="pt-4 border-t border-(--color-border)/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-(--color-text-secondary) font-mono-tabular">
                {wordCount > 0 ? (
                  <>
                    <span>
                      {wordCount} words · {charCount.toLocaleString()} chars · {estLabel}
                    </span>
                    {!isLocalEngine && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            cloudOverLimit || cloudInsufficientCredits
                              ? 'text-(--color-danger) font-semibold'
                              : 'text-(--color-system-blue) font-medium'
                          }
                        >
                          {cloudOverLimit
                            ? `Max ${MAX_CLOUD_TTS_CHARS.toLocaleString()} credits/job`
                            : cloudInsufficientCredits
                              ? 'Insufficient credits'
                              : `Est. cost: ${trimmedCharCount.toLocaleString()} credits`}
                        </span>
                        {cloudInsufficientCredits && (
                          <button
                            type="button"
                            onClick={() => openTopUp()}
                            className="font-sans text-xs font-semibold text-(--color-system-blue) hover:underline cursor-pointer"
                          >
                            Top Up →
                          </button>
                        )}
                      </>
                    )}
                  </>
                ) : (
                  <span className="font-sans text-(--color-text-tertiary)">
                    Word count, audio duration, and credit estimate appear as you type.
                  </span>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 shrink-0">
                {charCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setText('');
                      localStorage.removeItem('voicey_draft_text');
                    }}
                    aria-label="Clear script"
                    title="Clear script"
                    className="voicey-glass-pill w-9 h-9 rounded-full flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-danger) transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}

                <button
                  id="generate-btn"
                  type="button"
                  onClick={() => void handleGenerate()}
                  disabled={!canGenerate}
                  className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-5 py-2.5 text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                >
                  {isGenerating ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <VocalIcon className="w-4 h-4 shrink-0" />
                  )}
                  <span>{isGenerating ? 'Synthesizing…' : 'Generate'}</span>
                </button>
              </div>
            </footer>
          </section>

          {/* Status Indicator While Generating */}
          <AnimatePresence initial={false}>
            {isGenerating && (
              <m.div
                key="synth-status"
                role="status"
                aria-live="polite"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                className="voicey-glass-inner rounded-2xl px-4 py-3 flex items-center gap-3 text-xs text-(--color-text-secondary)"
              >
                <Loader2 className="w-4 h-4 animate-spin text-(--color-system-blue) shrink-0" />
                <span>{generationStatusLabel || 'Synthesizing speech…'}</span>
              </m.div>
            )}
          </AnimatePresence>
        </div>

        {/* Floating Liquid Glass Playback Transport Dock */}
        <AnimatePresence>
          {currentResult && !isGenerating && (
            <m.div
              key={currentResult.generation_id}
              ref={playerContainerRef}
              initial={{ opacity: 0, y: 14, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.28 }}
              className="scroll-mt-4 scroll-mb-[calc(6rem+env(safe-area-inset-bottom))]"
            >
              <TransportPlayerDock
                key={currentResult.generation_id}
                audioUrl={currentResult.audio_url}
                genId={currentResult.generation_id}
                durationHint={currentResult.metrics.audio_duration_sec}
                voiceName={currentResult.voice_name ?? 'Studio Output'}
                onReroll={
                  isLocalEngine
                    ? () => {
                        const target = text.trim() || currentResult.input_text || '';
                        if (target) {
                          if (!text.trim()) setText(target);
                          void handleGenerate(Math.floor(Math.random() * 1_000_000), target);
                        }
                      }
                    : undefined
                }
                onReport={
                  !isLocalEngine
                    ? () =>
                        setReportTarget({
                          jobId: currentResult.generation_id,
                          label: `${currentResult.voice_name ?? 'Studio Output'} · ${
                            (currentResult.input_text || text).trim().slice(0, 48) || 'Generated clip'
                          }`,
                        })
                    : undefined
                }
                disabled={isGenerating}
              />
            </m.div>
          )}
        </AnimatePresence>
      </div>

      <ConsentModal isOpen={isConsentModalOpen} onClose={() => setIsConsentModalOpen(false)} />
      {!isLocalEngine && (
        <ReportAudioModal
          isOpen={reportTarget !== null}
          targetJobId={reportTarget?.jobId}
          itemLabel={reportTarget?.label || ''}
          onClose={() => setReportTarget(null)}
        />
      )}
    </>
  );
};
