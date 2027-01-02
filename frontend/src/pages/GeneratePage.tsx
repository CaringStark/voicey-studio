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
  Trash2,
  X,
} from 'lucide-react';
import {
  SUPPORTED_LANGUAGES,
  calculateEngineCredits,
  getEngineSpec,
} from '../../../shared';
import { ReportAudioModal } from '../components/audio/ReportAudioModal';
import { TransportPlayerDock } from '../components/audio/TransportPlayerDock';
import { CustomSelect, type SelectOption } from '../components/common/CustomSelect';
import { FloatingMenuPortal } from '../components/common/FloatingMenuPortal';
import { SwipeableDialog } from '../components/common/SwipeableDialog';
import { DialogueBlockCard } from '../components/studio/DialogueBlockCard';
import { ImportScriptDialog } from '../components/studio/ImportScriptDialog';
import { SelectVoiceModal } from '../components/studio/SelectVoiceModal';
import { STARTER_TEMPLATES } from '../components/studio/starterTemplates';
import { StudioSettingsPanel } from '../components/studio/StudioSettingsPanel';
import { ConsentModal } from '../components/voice/ConsentModal';
import { FileUp, History } from 'lucide-react';
import { useSingleAudioPreview } from '../hooks/useSingleAudioPreview';
import { apiService, getApiBaseUrl } from '../services/api';
import { useAppStore } from '../stores/useAppStore';
import { useAuthStore } from '../stores/useAuthStore';
import { useBillingStore } from '../stores/useBillingStore';
import { useIsLocalEngine } from '../stores/useRuntimeStore';
import { useToastStore } from '../stores/useToastStore';
import { isBlockDirty, useWorkspaceStore } from '../stores/useWorkspaceStore';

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

function resolveMediaUrl(url: string): string {
  if (/^(https?:|blob:)/i.test(url)) return url;
  const origin = getApiBaseUrl().replace(/\/api\/v1$/, '');
  return `${origin}${url.startsWith('/') ? '' : '/'}${url}`;
}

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

const LocalGenerateWorkspace: React.FC = () => {
  const {
    voices,
    selectedVoiceId,
    setSelectedVoiceId,
    isGenerating,
    generationStatusLabel,
    currentResult,
    synthesizeText,
    lastError,
    clearError,
  } = useAppStore();
  const { showToast } = useToastStore();

  const [text, setText] = useState(() => localStorage.getItem('voicey_draft_text') ?? '');
  const [language, setLanguage] = useState('English');
  const [temperature, setTemperature] = useState(0.7);
  const [speed, setSpeed] = useState(1.0);
  const [isConsentModalOpen, setIsConsentModalOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const { playingId: previewPlayingId, toggle: togglePreviewAudio, stop: stopPreviewAudio } =
    useSingleAudioPreview();
  const pickerCardRef = useRef<HTMLElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    localStorage.setItem('voicey_draft_text', text);
  }, [text]);

  const activeClonedVoice = voices.find((v) => v.id === selectedVoiceId) ?? voices[0];
  const previewUrl = activeClonedVoice
    ? activeClonedVoice.audio_url || apiService.getVoiceAudioUrl(activeClonedVoice.id)
    : undefined;
  const isClonedPreviewPlaying =
    Boolean(activeClonedVoice) && previewPlayingId === `voice:${activeClonedVoice?.id}`;

  const trimmedText = text.trim();
  const charCount = text.length;
  const wordCount = trimmedText ? trimmedText.split(/\s+/).length : 0;
  const estSeconds = Math.max(wordCount > 0 ? 1 : 0, Math.round((wordCount / WPM) * 60));
  const estLabel =
    estSeconds < 60 ? `~${estSeconds}s audio` : `~${Math.round(estSeconds / 60)}m audio`;

  const canGenerate = trimmedText.length > 0 && !isGenerating && Boolean(activeClonedVoice);

  const handleGenerate = async (overrideSeed?: number, overrideText?: string) => {
    const target = (overrideText ?? text).trim();
    if (!target || isGenerating) return;

    await synthesizeText({
      text: target,
      mode: 'voice_clone',
      speed,
      temperature,
      seed: overrideSeed ?? Math.floor(Math.random() * 1_000_000),
      language,
    });

    const state = useAppStore.getState();
    if (!state.lastError && state.currentResult) {
      showToast({
        type: 'success',
        title: 'Speech generated',
        message: `${state.currentResult.metrics.audio_duration_sec.toFixed(1)}s · ready to play`,
      });
    }
  };

  return (
    <>
      <div className="min-h-full flex flex-col justify-between gap-5 px-3 sm:px-7 py-5 sm:py-7 max-w-5xl mx-auto w-full">
        <div className="space-y-5">
          <div className="flex items-center justify-center">
            <div className="voicey-glass-pill rounded-full p-1 inline-flex items-center gap-1">
              <span className="voicey-segment-active rounded-full px-5 py-1.5 text-[13px] font-medium text-(--color-text)">
                Local GPU · Voice Clone
              </span>
            </div>
          </div>

          <AnimatePresence initial={false}>
            {lastError && (
              <m.div
                key="local-error"
                role="alert"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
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

          <section className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch">
            <article
              ref={pickerCardRef}
              data-tour="voice-card"
              className="md:col-span-5 voicey-glass-inner rounded-[18px] p-4 flex flex-col justify-between gap-3 relative"
            >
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
                    onClick={() => {
                      if (activeClonedVoice && previewUrl) {
                        togglePreviewAudio(`voice:${activeClonedVoice.id}`, previewUrl);
                      }
                    }}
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
                        {selected && <Check className="w-3.5 h-3.5 text-(--color-system-blue) shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </FloatingMenuPortal>
            </article>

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

            <article className="md:col-span-4 voicey-glass-inner rounded-[18px] p-4 flex flex-col justify-between gap-3">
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
                  <span className="text-[10px] text-(--color-text-tertiary) block">Variation</span>
                  <input
                    type="range"
                    min={0.1}
                    max={1.4}
                    step={0.1}
                    value={temperature}
                    onChange={(e) => setTemperature(parseFloat(e.target.value))}
                    className="w-full h-1.5 cursor-pointer accent-(--color-system-blue)"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[10px] text-(--color-text-tertiary) block">Speed</span>
                  <input
                    type="range"
                    min={0.7}
                    max={1.5}
                    step={0.1}
                    value={speed}
                    onChange={(e) => setSpeed(parseFloat(e.target.value))}
                    className="w-full h-1.5 cursor-pointer accent-(--color-system-blue)"
                  />
                </label>
              </div>
            </article>
          </section>

          <section
            data-tour="script-editor"
            className="voicey-glass-card rounded-[22px] p-4 sm:p-6 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-(--color-text-secondary)">Script</span>
              {trimmedText.length === 0 ? (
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
              className="w-full bg-transparent border-0 p-0 text-[15px] sm:text-base leading-relaxed text-(--color-text) placeholder:text-(--color-text-tertiary) focus:outline-none resize-y min-h-36 max-h-[45dvh]"
            />

            <footer className="pt-4 border-t border-(--color-border)/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs text-(--color-text-secondary) font-mono-tabular">
                {wordCount > 0
                  ? `${wordCount} words · ${charCount.toLocaleString()} chars · ${estLabel}`
                  : 'Word count and audio duration appear as you type.'}
              </span>
              <div className="flex items-center justify-end gap-2.5">
                {charCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setText('')}
                    aria-label="Clear script"
                    className="voicey-glass-pill w-9 h-9 rounded-full flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-danger) cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  id="generate-btn"
                  type="button"
                  onClick={() => void handleGenerate()}
                  disabled={!canGenerate}
                  className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-5 py-2.5 text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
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

          {isGenerating && (
            <div
              role="status"
              aria-live="polite"
              className="voicey-glass-inner rounded-2xl px-4 py-3 flex items-center gap-3 text-xs text-(--color-text-secondary)"
            >
              <Loader2 className="w-4 h-4 animate-spin text-(--color-system-blue) shrink-0" />
              <span>{generationStatusLabel || 'Synthesizing speech…'}</span>
            </div>
          )}
        </div>

        <AnimatePresence>
          {currentResult && !isGenerating && (
            <m.div
              key={currentResult.generation_id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.2 }}
            >
              <TransportPlayerDock
                audioUrl={currentResult.audio_url}
                genId={currentResult.generation_id}
                durationHint={currentResult.metrics.audio_duration_sec}
                voiceName={currentResult.voice_name ?? 'Studio Output'}
                onReroll={() => {
                  const target = text.trim() || currentResult.input_text || '';
                  if (target) {
                    if (!text.trim()) setText(target);
                    void handleGenerate(Math.floor(Math.random() * 1_000_000), target);
                  }
                }}
                disabled={isGenerating}
              />
            </m.div>
          )}
        </AnimatePresence>
      </div>

      <ConsentModal isOpen={isConsentModalOpen} onClose={() => setIsConsentModalOpen(false)} />
    </>
  );
};

const CloudStudioWorkspace: React.FC = () => {
  const { user } = useAuthStore();
  const openTopUp = useBillingStore((s) => s.openTopUp);
  const { showToast } = useToastStore();

  const {
    blocks,
    selectedBlockId,
    selectBlock,
    addBlock,
    moveBlock,
    assignVoiceToBlock,
    loadBlocksFromSeeds,
    clearWorkspace,
    isBatchGenerating,
    isStitching,
    workspaceError,
    clearWorkspaceError,
    stitchedMaster,
    generateAllDirtyBlocks,
  } = useWorkspaceStore();

  const { playingId: blockPlayingId, toggle: toggleBlockPreview } = useSingleAudioPreview();
  const [voicePickerTargetId, setVoicePickerTargetId] = useState<string | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [mobileSheetTab, setMobileSheetTab] = useState<'settings' | 'history' | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [reportTarget, setReportTarget] = useState<{ jobId: string; label: string } | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);

  const activeBlock = blocks.find((b) => b.id === selectedBlockId) ?? blocks[0]!;
  const pickerBlock = voicePickerTargetId
    ? blocks.find((b) => b.id === voicePickerTargetId) ?? activeBlock
    : activeBlock;
  const nonEmptyBlocks = blocks.filter((b) => b.text.trim().length > 0);
  const dirtyBlocks = nonEmptyBlocks.filter(isBlockDirty);
  const targetBlocks = dirtyBlocks.length > 0 ? dirtyBlocks : nonEmptyBlocks;
  const totalChars = nonEmptyBlocks.reduce((sum, b) => sum + b.text.trim().length, 0);
  const estimatedCredits = targetBlocks.reduce(
    (sum, b) => sum + calculateEngineCredits(b.text.trim().length, b.engine),
    0
  );
  const anyOverLimit = nonEmptyBlocks.some(
    (b) => b.text.trim().length > getEngineSpec(b.engine).maxCharsPerJob
  );
  const anyGenerating =
    isBatchGenerating || blocks.some((b) => b.status === 'queued' || b.status === 'processing');
  const balance = user?.character_balance ?? 0;
  const compactBalance =
    balance >= 10_000 ? `${(balance / 1000).toFixed(1).replace(/\.0$/, '')}K` : balance.toLocaleString();
  const insufficientCredits = user ? estimatedCredits > balance : false;
  const unverified = user ? !user.email_verified : false;
  const canGenerateAll =
    nonEmptyBlocks.length > 0 &&
    !anyGenerating &&
    !anyOverLimit &&
    !insufficientCredits &&
    !unverified;

  const singleCompletedBlock = blocks.filter((b) => b.status === 'completed' && b.audioUrl);
  const activePlayerProps = stitchedMaster
    ? {
        audioUrl: stitchedMaster.objectUrl,
        genId: `studio_${blocks.length}`,
        durationHint: stitchedMaster.totalDurationSec,
        voiceName: `Studio Mix (${stitchedMaster.offsets.length} clips)`,
        segments: stitchedMaster.offsets,
        stitchedBlob: stitchedMaster.blob,
      }
    : singleCompletedBlock.length === 1
      ? {
          audioUrl: resolveMediaUrl(singleCompletedBlock[0]!.audioUrl!),
          genId: singleCompletedBlock[0]!.jobId || singleCompletedBlock[0]!.id,
          durationHint: singleCompletedBlock[0]!.audioDurationSec ?? 0,
          voiceName:
            singleCompletedBlock[0]!.generatedVoiceName || singleCompletedBlock[0]!.voiceName,
          isOutdatedTake: isBlockDirty(singleCompletedBlock[0]!),
        }
      : null;

  const handleGenerateAll = async () => {
    if (!canGenerateAll) return;
    const { generated, failed } = await generateAllDirtyBlocks();
    if (generated > 0 && failed === 0) {
      showToast({
        type: 'success',
        title: generated === 1 ? 'Clip ready' : `${generated} clips ready`,
        message: 'Press play below to listen.',
      });
    } else if (failed > 0 && generated > 0) {
      showToast({
        type: 'info',
        title: `${generated} ready · ${failed} failed`,
        message: 'Failed lines were refunded automatically.',
      });
    }
  };

  const generateLabel = isStitching
    ? 'Stitching…'
    : anyGenerating
      ? 'Generating…'
      : dirtyBlocks.length > 0 && dirtyBlocks.length < nonEmptyBlocks.length
        ? `Update ${dirtyBlocks.length} Line${dirtyBlocks.length === 1 ? '' : 's'}`
        : 'Generate';

  return (
    <>
      <div className="h-full overflow-hidden flex flex-col max-w-6xl mx-auto w-full">
        {/* Main Scrollable Canvas + Desktop Right Settings Panel */}
        <div className="flex-1 min-h-0 px-3 sm:px-6 py-4 sm:py-6 flex flex-col gap-4 overflow-y-auto overscroll-contain">
          <AnimatePresence initial={false}>
            {workspaceError && (
              <m.div
                key="studio-error"
                role="alert"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="voicey-glass-inner rounded-2xl p-3.5 border border-(--color-danger)/40 bg-(--color-danger-soft) flex items-start gap-2.5 text-xs"
              >
                <AlertCircle className="w-4 h-4 text-(--color-danger) shrink-0 mt-0.5" />
                <p className="flex-1 text-(--color-text) wrap-break-word">{workspaceError}</p>
                <button
                  type="button"
                  onClick={clearWorkspaceError}
                  aria-label="Dismiss error"
                  className="text-(--color-danger) hover:opacity-75 p-0.5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </m.div>
            )}
          </AnimatePresence>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start flex-1">
            {/* Left Canvas */}
            <section
              data-tour="script-editor"
              aria-label="Text-to-speech script canvas"
              className="lg:col-span-8 flex flex-col gap-4 min-w-0"
            >
              {/* Subtle Top Utility Strip */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setIsImportOpen(true)}
                  className="voicey-glass-pill rounded-full px-3.5 py-1.5 text-xs font-medium text-(--color-text) inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                >
                  <FileUp className="w-3.5 h-3.5 text-(--color-system-blue)" />
                  <span>Import Script</span>
                </button>

                {(blocks.length > 1 || totalChars > 0) && (
                  <button
                    type="button"
                    onClick={clearWorkspace}
                    className="voicey-glass-pill rounded-full px-3 py-1.5 text-xs font-medium text-(--color-text-secondary) hover:text-(--color-danger) inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              {/* Dialogue Blocks */}
              <div className="space-y-3">
                {blocks.map((block, index) => (
                  <DialogueBlockCard
                    key={block.id}
                    block={block}
                    index={index}
                    totalBlocks={blocks.length}
                    isSelected={block.id === activeBlock.id}
                    isPlaying={blockPlayingId === `blk:${block.id}`}
                    isDragging={dragIndex === index}
                    onSelect={() => selectBlock(block.id)}
                    onOpenVoicePicker={() => {
                      selectBlock(block.id);
                      setVoicePickerTargetId(block.id);
                    }}
                    onTogglePlay={() => {
                      if (block.audioUrl) {
                        toggleBlockPreview(`blk:${block.id}`, resolveMediaUrl(block.audioUrl));
                      }
                    }}
                    onSubmitShortcut={() => void handleGenerateAll()}
                    onDragStart={() => setDragIndex(index)}
                    onDragOver={(e) => {
                      if (dragIndex !== null && dragIndex !== index) {
                        e.preventDefault();
                      }
                    }}
                    onDrop={() => {
                      if (dragIndex !== null && dragIndex !== index) {
                        moveBlock(dragIndex, index);
                      }
                      setDragIndex(null);
                    }}
                    onDragEnd={() => setDragIndex(null)}
                  />
                ))}
              </div>

              {/* Centered + Add Speaker Divider */}
              <div className="relative flex items-center justify-center py-1">
                <div aria-hidden="true" className="absolute inset-x-0 h-px bg-(--color-border)/50" />
                <button
                  type="button"
                  onClick={() => addBlock()}
                  className="relative z-10 voicey-glass-pill rounded-full px-4 py-1.5 text-xs font-medium text-(--color-text) hover:text-(--color-system-blue) inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Speaker</span>
                </button>
              </div>

              {/* 1-Tap Starter Examples (disappear once writing starts) */}
              {totalChars === 0 && (
                <div className="space-y-2 pt-1">
                  <span className="text-[11px] font-medium text-(--color-text-tertiary) block px-1">
                    Try an example
                  </span>
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                    {STARTER_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => loadBlocksFromSeeds(tpl.blocks)}
                        className="shrink-0 voicey-glass-inner hover:border-(--color-system-blue)/40 rounded-full px-3.5 py-1.5 text-xs font-medium text-(--color-text) inline-flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <span>{tpl.name}</span>
                        <span className="text-[10px] text-(--color-text-tertiary)">
                          {tpl.engineBadge}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Audio Player — strictly hidden until audio exists */}
              <AnimatePresence>
                {activePlayerProps && !anyGenerating && (
                  <m.div
                    key={activePlayerProps.genId}
                    ref={playerContainerRef}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                  >
                    <TransportPlayerDock
                      audioUrl={activePlayerProps.audioUrl}
                      genId={activePlayerProps.genId}
                      durationHint={activePlayerProps.durationHint}
                      voiceName={activePlayerProps.voiceName}
                      isOutdatedTake={
                        'isOutdatedTake' in activePlayerProps
                          ? activePlayerProps.isOutdatedTake
                          : false
                      }
                      segments={'segments' in activePlayerProps ? activePlayerProps.segments : undefined}
                      stitchedBlob={
                        'stitchedBlob' in activePlayerProps ? activePlayerProps.stitchedBlob : null
                      }
                      onReport={
                        !('stitchedBlob' in activePlayerProps)
                          ? () =>
                              setReportTarget({
                                jobId: activePlayerProps.genId,
                                label: activePlayerProps.voiceName,
                              })
                          : undefined
                      }
                      disabled={anyGenerating || isStitching}
                    />
                  </m.div>
                )}
              </AnimatePresence>

              {/* Desktop Action Bar */}
              <div className="hidden lg:flex items-center justify-between gap-4 pt-3 border-t border-(--color-border)/50 mt-auto">
                <div className="text-xs font-mono-tabular text-(--color-text-secondary)">
                  {compactBalance} credits left
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={[
                      'text-xs font-mono-tabular',
                      anyOverLimit || insufficientCredits
                        ? 'text-(--color-danger) font-semibold'
                        : 'text-(--color-text-secondary)',
                    ].join(' ')}
                  >
                    {totalChars > 0
                      ? anyOverLimit
                        ? 'Line too long'
                        : insufficientCredits
                          ? `Need ${estimatedCredits.toLocaleString()} credits`
                          : `${totalChars.toLocaleString()} chars · Est. ${estimatedCredits.toLocaleString()} cr`
                      : '0 chars'}
                  </span>

                  {insufficientCredits && (
                    <button
                      type="button"
                      onClick={() => openTopUp()}
                      className="text-xs font-semibold text-(--color-system-blue) hover:underline cursor-pointer"
                    >
                      Top Up
                    </button>
                  )}

                  <button
                    id="generate-btn"
                    type="button"
                    disabled={!canGenerateAll}
                    onClick={() => void handleGenerateAll()}
                    className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-6 py-2.5 text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {anyGenerating || isStitching ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <VocalIcon className="w-4 h-4 shrink-0" />
                    )}
                    <span>{generateLabel}</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Right Clean Settings & History Column (Desktop) */}
            <div className="hidden lg:block lg:col-span-4 sticky top-4">
              <StudioSettingsPanel
                block={activeBlock}
                onOpenVoicePicker={() => setVoicePickerTargetId(activeBlock.id)}
              />
            </div>
          </div>
        </div>

        {/* Mobile Sticky Bottom TTS Dock (Noiz-inspired 3-row layout) */}
        <div
          className="lg:hidden z-30 voicey-glass-nav border-t border-(--color-border)/60 px-3 pt-2.5 space-y-2 shrink-0"
          style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        >
          {/* Row 1: Voice Pill + Settings + History */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVoicePickerTargetId(activeBlock.id)}
              className="flex-1 min-w-0 voicey-glass-pill rounded-2xl px-2.5 py-2 flex items-center gap-2.5 text-left border border-(--color-system-blue)/35 cursor-pointer"
            >
              <span className="w-7 h-7 rounded-full bg-(--color-primary-soft) text-[11px] font-semibold text-(--color-system-blue) flex items-center justify-center shrink-0">
                {getInitials(activeBlock.voiceName)}
              </span>
              <span className="text-xs font-semibold text-(--color-text) truncate flex-1">
                {activeBlock.voiceName}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-(--color-text-secondary) shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setMobileSheetTab('settings')}
              aria-label="Open voice settings"
              className="w-11 h-11 rounded-2xl voicey-glass-pill flex items-center justify-center text-(--color-text) shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setMobileSheetTab('history')}
              aria-label="Open history"
              className="w-11 h-11 rounded-2xl voicey-glass-pill flex items-center justify-center text-(--color-text) shrink-0 cursor-pointer"
            >
              <History className="w-4 h-4" />
            </button>
          </div>

          {/* Row 2: Full-width Generate CTA */}
          <button
            type="button"
            disabled={!canGenerateAll}
            onClick={() => void handleGenerateAll()}
            className="w-full h-11 voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {anyGenerating || isStitching ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <VocalIcon className="w-4 h-4 shrink-0" />
            )}
            <span>{generateLabel}</span>
          </button>

          {/* Row 3: Micro-status footer */}
          <div className="flex items-center justify-between text-[11px] font-mono-tabular px-1">
            <span className="text-(--color-text-secondary)">{compactBalance} credits left</span>
            <span
              className={
                anyOverLimit || insufficientCredits
                  ? 'text-(--color-danger) font-semibold'
                  : 'text-(--color-text-secondary)'
              }
            >
              {insufficientCredits ? (
                <button
                  type="button"
                  onClick={() => openTopUp()}
                  className="font-sans font-semibold text-(--color-system-blue) underline cursor-pointer"
                >
                  Top up credits
                </button>
              ) : totalChars > 0 ? (
                `Est. ${estimatedCredits.toLocaleString()} cr`
              ) : (
                '0 chars'
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Unified Select Voice Modal (Bottom Sheet on Mobile, Centered Modal on Desktop) */}
      <SelectVoiceModal
        isOpen={voicePickerTargetId !== null}
        onClose={() => setVoicePickerTargetId(null)}
        activeVoiceMode={pickerBlock.voiceMode}
        activeSpeakerId={pickerBlock.speakerId}
        activeEngine={pickerBlock.engine}
        onSelect={(selection) => {
          if (voicePickerTargetId) {
            assignVoiceToBlock(voicePickerTargetId, selection);
          }
        }}
      />

      {/* Mobile Settings / History Bottom Sheet */}
      <SwipeableDialog
        isOpen={mobileSheetTab !== null}
        onClose={() => setMobileSheetTab(null)}
        maxWidthClass="max-w-md"
        panelClassName="voicey-dialog-surface rounded-t-[24px] p-4 max-h-[80dvh] overflow-y-auto"
        ariaLabelledBy="mobile-studio-sheet-title"
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 id="mobile-studio-sheet-title" className="text-sm font-semibold text-(--color-text)">
              {mobileSheetTab === 'history' ? 'History' : 'Settings'}
            </h3>
            <button
              type="button"
              onClick={() => setMobileSheetTab(null)}
              aria-label="Close panel"
              className="w-8 h-8 rounded-full voicey-glass-pill flex items-center justify-center text-(--color-text-secondary) cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {mobileSheetTab && (
            <StudioSettingsPanel
              block={activeBlock}
              defaultTab={mobileSheetTab}
              hideTabs
              onOpenVoicePicker={() => {
                setMobileSheetTab(null);
                setVoicePickerTargetId(activeBlock.id);
              }}
            />
          )}
        </div>
      </SwipeableDialog>

      <ImportScriptDialog isOpen={isImportOpen} onClose={() => setIsImportOpen(false)} />
      <ReportAudioModal
        isOpen={reportTarget !== null}
        targetJobId={reportTarget?.jobId}
        itemLabel={reportTarget?.label || ''}
        onClose={() => setReportTarget(null)}
      />
    </>
  );
};

export const GeneratePage: React.FC = () => {
  const isLocalEngine = useIsLocalEngine();
  return isLocalEngine ? <LocalGenerateWorkspace /> : <CloudStudioWorkspace />;
};
