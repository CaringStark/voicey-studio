import React, { useState } from 'react';
import { AlertCircle, Loader2, Sparkles, Wand2, X } from 'lucide-react';
import { MAX_CLOUD_TTS_CHARS, SUPPORTED_LANGUAGES } from '../../../shared';
import { TransportPlayerDock } from '../components/audio/TransportPlayerDock';
import { CustomSelect, type SelectOption } from '../components/common/CustomSelect';
import { apiService } from '../services/api';
import { useAppStore } from '../stores/useAppStore';
import { useAuthStore } from '../stores/useAuthStore';
import { useBillingStore } from '../stores/useBillingStore';
import { useToastStore } from '../stores/useToastStore';

const LANGUAGE_OPTIONS: SelectOption[] = [...SUPPORTED_LANGUAGES];

const EXAMPLE_PROMPTS = [
  'Warm late-night podcast host with a calm, reassuring smile',
  'Crisp energetic creator perfect for quick product intros',
  'Gentle storyteller with soft pacing for bedtime stories',
  'Deep, confident trailer voice with dramatic presence',
] as const;

export const VoiceDesignPage: React.FC = () => {
  const { isGenerating, currentResult, synthesizeText, lastError, clearError } = useAppStore();
  const { user } = useAuthStore();
  const openTopUp = useBillingStore((s) => s.openTopUp);
  const { showToast } = useToastStore();

  const [voiceDescription, setVoiceDescription] = useState('');
  const [language, setLanguage] = useState('English');
  const [styleInstruction, setStyleInstruction] = useState('');
  const [text, setText] = useState('');
  const [isCasualising, setIsCasualising] = useState(false);

  const trimmedText = text.trim();
  const charCount = trimmedText.length;
  const overLimit = charCount > MAX_CLOUD_TTS_CHARS;
  const insufficient = user ? charCount > user.character_balance : false;
  const unverified = user ? !user.email_verified : false;
  const canGenerate =
    charCount > 0 &&
    voiceDescription.trim().length >= 10 &&
    !overLimit &&
    !insufficient &&
    !unverified &&
    !isGenerating;

  const handleCasualise = async () => {
    if (!trimmedText) return;
    setIsCasualising(true);
    try {
      const res = await apiService.casualiseScript({ text: trimmedText, language });
      setText(res.casualised_text);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Casualise failed',
        message: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setIsCasualising(false);
    }
  };

  const handleGenerate = async () => {
    if (!canGenerate) return;
    await synthesizeText({
      text: trimmedText,
      mode: 'voice_design',
      voiceDescription: voiceDescription.trim(),
      styleInstruction: styleInstruction.trim(),
      language,
      speed: 1.0,
      temperature: 0.7,
      seed: Math.floor(Math.random() * 1_000_000),
    });

    const state = useAppStore.getState();
    if (!state.lastError && state.currentResult) {
      showToast({
        type: 'success',
        title: 'Voice created',
        message: `${state.currentResult.metrics.audio_duration_sec.toFixed(1)}s · ready to play`,
      });
    }
  };

  return (
    <div className="px-4 sm:px-8 py-5 sm:py-8 max-w-4xl mx-auto space-y-6 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="space-y-1">
        <h3 className="text-[20px] font-semibold tracking-tight text-(--color-text)">
          Design a Voice
        </h3>
        <p className="text-xs sm:text-sm text-(--color-text-secondary)">
          Describe the voice you imagine in plain words, then type what you want it to say.
        </p>
      </div>

      {lastError && (
        <div
          role="alert"
          className="rounded-2xl p-3.5 border border-(--color-danger)/40 bg-(--color-danger-soft) flex items-start gap-2.5 text-xs"
        >
          <AlertCircle className="w-4 h-4 text-(--color-danger) shrink-0 mt-0.5" />
          <span className="flex-1 text-(--color-text)">{lastError}</span>
          <button
            type="button"
            onClick={clearError}
            aria-label="Dismiss error"
            className="text-(--color-danger) cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <section className="voicey-glass-card rounded-[24px] p-5 sm:p-6 space-y-5">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="vd-page-desc"
              className="text-xs font-medium text-(--color-text-secondary)"
            >
              Describe the voice
            </label>
            <span className="font-mono-tabular text-[11px] text-(--color-text-tertiary)">
              {voiceDescription.trim().length}/400
            </span>
          </div>
          <textarea
            id="vd-page-desc"
            value={voiceDescription}
            onChange={(e) => setVoiceDescription(e.target.value)}
            maxLength={400}
            rows={2}
            placeholder="e.g. Warm late-night radio host, calm baritone, gentle smile…"
            className="w-full rounded-2xl border border-(--color-border) bg-(--color-surface-muted)/45 p-3.5 text-sm text-(--color-text) placeholder:text-(--color-text-tertiary) focus:border-(--color-system-blue) focus:outline-none resize-y"
          />

          <div className="flex flex-wrap gap-1.5">
            {EXAMPLE_PROMPTS.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setVoiceDescription(example)}
                className="voicey-glass-pill rounded-full px-3 py-1 text-[11px] text-(--color-text-secondary) hover:text-(--color-text) transition-colors cursor-pointer"
              >
                {example}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-(--color-text-secondary) block">Language</span>
            <CustomSelect
              value={language}
              onChange={setLanguage}
              options={LANGUAGE_OPTIONS}
              size="sm"
            />
          </div>
          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-(--color-text-secondary) inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-(--color-system-blue)" />
              Mood or tone <span className="text-(--color-text-tertiary)">(optional)</span>
            </span>
            <input
              type="text"
              value={styleInstruction}
              onChange={(e) => setStyleInstruction(e.target.value)}
              maxLength={240}
              placeholder="e.g. Calm and reassuring…"
              className="w-full rounded-xl border border-(--color-border) bg-(--color-surface-muted)/45 px-3 py-2 text-xs text-(--color-text) placeholder:text-(--color-text-tertiary) focus:border-(--color-system-blue) focus:outline-none"
            />
          </label>
        </div>

        <div className="space-y-2 pt-3 border-t border-(--color-border)/50">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-(--color-text-secondary)">Script</span>
            <button
              type="button"
              disabled={!trimmedText || isCasualising}
              onClick={() => void handleCasualise()}
              className="voicey-glass-pill rounded-full px-3 py-1 text-[11px] font-medium text-(--color-text) inline-flex items-center gap-1 disabled:opacity-45 cursor-pointer"
            >
              {isCasualising ? (
                <Loader2 className="w-3 h-3 animate-spin text-(--color-system-blue)" />
              ) : (
                <Wand2 className="w-3 h-3 text-(--color-system-blue)" />
              )}
              <span>Casualise</span>
            </button>
          </div>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            placeholder="Write what you want your new voice to say…"
            className="w-full bg-transparent border-0 p-0 text-[15px] leading-relaxed text-(--color-text) placeholder:text-(--color-text-tertiary) focus:outline-none resize-y min-h-28"
          />
        </div>

        <div className="pt-3 border-t border-(--color-border)/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs font-mono-tabular text-(--color-text-secondary) flex items-center gap-2 flex-wrap">
            <span>{charCount.toLocaleString()} chars</span>
            <span aria-hidden="true">·</span>
            <span className={overLimit || insufficient ? 'text-(--color-danger) font-semibold' : 'text-(--color-system-blue) font-medium'}>
              {overLimit
                ? `Max ${MAX_CLOUD_TTS_CHARS.toLocaleString()} chars`
                : insufficient
                  ? 'Insufficient credits'
                  : `Est. ${charCount.toLocaleString()} credits`}
            </span>
            {insufficient && (
              <button
                type="button"
                onClick={() => openTopUp()}
                className="font-sans text-xs font-semibold text-(--color-system-blue) hover:underline cursor-pointer"
              >
                Top Up →
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={!canGenerate}
            onClick={() => void handleGenerate()}
            className="w-full sm:w-auto voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-6 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isGenerating && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{isGenerating ? 'Creating…' : 'Generate Speech'}</span>
          </button>
        </div>
      </section>

      {currentResult && !isGenerating && (
        <TransportPlayerDock
          audioUrl={currentResult.audio_url}
          genId={currentResult.generation_id}
          durationHint={currentResult.metrics.audio_duration_sec}
          voiceName={currentResult.voice_name ?? 'Designed Voice'}
          disabled={isGenerating}
        />
      )}
    </div>
  );
};
