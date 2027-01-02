import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Mic,
  Pause,
  Play,
  Scissors,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../../../shared';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { CustomSelect, type SelectOption } from '../components/common/CustomSelect';
import { useSingleAudioPreview } from '../hooks/useSingleAudioPreview';
import { apiService } from '../services/api';
import { useAppStore } from '../stores/useAppStore';
import { useToastStore } from '../stores/useToastStore';
import { useWorkspaceStore } from '../stores/useWorkspaceStore';
import type { VoiceProfile } from '../types';
import {
  inspectAudioFileInBrowser,
  normalizeRecordedBlobToWavFile,
  trimAudioFileToWav,
} from '../utils/audioUtils';
import { extractWaveformPeaks } from '../utils/waveformPeaks';

const LANGUAGE_OPTIONS: SelectOption[] = [...SUPPORTED_LANGUAGES];

export const VoiceClonePage: React.FC = () => {
  const { voices, addVoice, deleteVoice, setActiveTab } = useAppStore();
  const { showToast } = useToastStore();
  const { playingId, toggle: togglePreview } = useSingleAudioPreview();

  const [file, setFile] = useState<File | null>(null);
  const [uploadedR2Key, setUploadedR2Key] = useState<string | null>(null);
  const [uploadedVoiceId, setUploadedVoiceId] = useState<string | null>(null);
  const [voiceName, setVoiceName] = useState('');
  const [language, setLanguage] = useState('English');
  const [referenceText, setReferenceText] = useState('');
  const [consentAcknowledged, setConsentAcknowledged] = useState(false);

  const [isValidating, setIsValidating] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [validationInfo, setValidationInfo] = useState<{
    valid: boolean;
    duration?: number;
    sample_rate?: number;
    error?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [waveformBars, setWaveformBars] = useState<number[]>([]);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [isPreviewingTrim, setIsPreviewingTrim] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<VoiceProfile | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (!audioPreviewUrl) return;
    const controller = new AbortController();
    void extractWaveformPeaks(audioPreviewUrl, 40, controller.signal).then((bars) => {
      if (!controller.signal.aborted) setWaveformBars(bars);
    });
    return () => {
      controller.abort();
      URL.revokeObjectURL(audioPreviewUrl);
    };
  }, [audioPreviewUrl]);

  useEffect(() => {
    if (!isRecording) return;
    const timer = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  const stopTrimPreview = () => {
    previewAudioRef.current?.pause();
    setIsPreviewingTrim(false);
  };

  const acceptAudioFile = async (selected: File) => {
    stopTrimPreview();
    setFile(selected);
    setAudioPreviewUrl(null);
    setWaveformBars([]);
    setTrimStart(0);
    setTrimEnd(0);
    setUploadedR2Key(null);
    setUploadedVoiceId(null);
    setError(null);
    setIsValidating(true);

    try {
      const res = await inspectAudioFileInBrowser(selected);
      setValidationInfo(res);
      if (!res.valid) {
        setError(res.error || 'Invalid audio clip.');
      } else {
        const fullDur = res.duration ?? 0;
        if (fullDur > 0) {
          setAudioPreviewUrl(URL.createObjectURL(selected));
          setTrimStart(0);
          setTrimEnd(fullDur > 15 ? Math.min(12, fullDur) : fullDur);
        }
        if (!voiceName) {
          setVoiceName(selected.name.replace(/\.[^/.]+$/, ''));
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to inspect audio file.');
    } finally {
      setIsValidating(false);
    }
  };

  const startRecording = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Microphone capture is unavailable here. Upload an audio file instead.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recordChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const rawBlob = new Blob(recordChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        try {
          const wavFile = await normalizeRecordedBlobToWavFile(
            rawBlob,
            `voice_recording_${Date.now()}.wav`
          );
          await acceptAudioFile(wavFile);
          if (!voiceName) setVoiceName('My Recorded Voice');
        } catch {
          setError('Could not process recording. Try uploading a WAV or MP3 clip.');
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordSeconds(0);
      setIsRecording(true);
    } catch {
      setError('Microphone permission denied. Allow mic access or upload a clip.');
    }
  };

  const stopRecording = () => {
    setIsRecording(false);
    mediaRecorderRef.current?.stop();
  };

  const resolvePreparedAudio = async () => {
    if (!file) throw new Error('Select or record a voice clip first.');
    const fullDur = validationInfo?.duration ?? 0;
    const isTrimmed =
      fullDur > 3 && (trimStart > 0.1 || (trimEnd > 0 && fullDur - trimEnd > 0.1));
    if (isTrimmed) {
      const trimmed = await trimAudioFileToWav(file, trimStart, trimEnd);
      return {
        preparedFile: trimmed.file,
        duration: trimmed.duration,
        sampleRate: trimmed.sampleRate,
      };
    }
    return {
      preparedFile: file,
      duration: fullDur || 5,
      sampleRate: validationInfo?.sample_rate || 24000,
    };
  };

  const ensureUploaded = async () => {
    const prepared = await resolvePreparedAudio();
    if (uploadedR2Key) {
      return {
        r2Key: uploadedR2Key,
        voiceId: uploadedVoiceId || undefined,
        duration: prepared.duration,
        sampleRate: prepared.sampleRate,
      };
    }
    const target = await apiService.requestVoiceUploadUrl({
      filename: prepared.preparedFile.name,
      content_type: prepared.preparedFile.type || 'audio/wav',
      byte_size: prepared.preparedFile.size,
    });
    await apiService.uploadVoiceToTarget(target, prepared.preparedFile);
    setUploadedR2Key(target.r2_key);
    setUploadedVoiceId(target.voice_id);
    return {
      r2Key: target.r2_key,
      voiceId: target.voice_id,
      duration: prepared.duration,
      sampleRate: prepared.sampleRate,
    };
  };

  const handleAutoTranscribe = async () => {
    if (!file || !validationInfo?.valid) return;
    setIsTranscribing(true);
    setError(null);
    try {
      const { r2Key } = await ensureUploaded();
      const res = await apiService.transcribeCloudVoice(r2Key);
      setReferenceText(res.transcript);
      if (res.detected_language) {
        const match = LANGUAGE_OPTIONS.find(
          (opt) => opt.value.toLowerCase() === res.detected_language.toLowerCase()
        );
        if (match) setLanguage(match.value);
      }
      showToast({ type: 'success', title: 'Transcript ready' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auto-transcribe failed.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleSave = async () => {
    if (!file || !validationInfo?.valid || !voiceName.trim() || !consentAcknowledged) {
      setError('Add a 3–30s audio sample, name your voice, and confirm consent.');
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      const { r2Key, voiceId, duration, sampleRate } = await ensureUploaded();
      const newVoice = await apiService.createCloudVoice({
        voice_id: voiceId,
        r2_key: r2Key,
        name: voiceName.trim(),
        language,
        reference_text: referenceText.trim() || undefined,
        duration_seconds: duration,
        sample_rate: sampleRate,
        consent_acknowledged: true,
        auto_transcribe: true,
      });
      await addVoice(newVoice);

      const ws = useWorkspaceStore.getState();
      const blockId = ws.selectedBlockId || ws.blocks[0]?.id;
      if (blockId) {
        ws.assignVoiceToBlock(blockId, {
          voiceMode: 'voice_clone',
          engine: 'qwen3_tts',
          speakerId: newVoice.id,
          voiceName: newVoice.name,
          defaultLanguage: newVoice.language,
        });
      }

      showToast({
        type: 'success',
        title: 'Voice created',
        message: `"${newVoice.name}" is ready in Text-to-Speech.`,
      });
      stopTrimPreview();
      setFile(null);
      setAudioPreviewUrl(null);
      setWaveformBars([]);
      setUploadedR2Key(null);
      setUploadedVoiceId(null);
      setVoiceName('');
      setReferenceText('');
      setConsentAcknowledged(false);
      setValidationInfo(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save voice profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUseInSpeech = (voice: VoiceProfile) => {
    const ws = useWorkspaceStore.getState();
    const blockId = ws.selectedBlockId || ws.blocks[0]?.id;
    if (blockId) {
      ws.assignVoiceToBlock(blockId, {
        voiceMode: 'voice_clone',
        engine: 'qwen3_tts',
        speakerId: voice.id,
        voiceName: voice.name,
        defaultLanguage: voice.language,
      });
    }
    setActiveTab('generate');
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      await deleteVoice(pendingDelete.id);
      showToast({ type: 'success', title: 'Voice removed' });
      setPendingDelete(null);
    } catch {
      showToast({ type: 'error', title: 'Could not delete voice' });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="px-4 sm:px-8 py-5 sm:py-8 max-w-4xl mx-auto space-y-6 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="space-y-1">
        <h3 className="text-[20px] font-semibold tracking-tight text-(--color-text)">
          Clone a Voice
        </h3>
        <p className="text-xs sm:text-sm text-(--color-text-secondary)">
          Upload or record 5–12 seconds of clear speech. Your voice works automatically with both Natural and Expressive delivery.
        </p>
      </div>

      <section className="voicey-glass-card rounded-[24px] p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-(--color-text-secondary)">Voice Sample</span>
          <button
            type="button"
            onClick={isRecording ? stopRecording : startRecording}
            className={[
              'rounded-full px-3.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors',
              isRecording
                ? 'bg-(--color-danger) text-white'
                : 'voicey-glass-pill text-(--color-system-blue)',
            ].join(' ')}
          >
            {isRecording ? (
              <>
                <Square className="w-3 h-3 fill-current" />
                <span className="font-mono-tabular">Stop ({recordSeconds}s)</span>
              </>
            ) : (
              <>
                <Mic className="w-3.5 h-3.5" />
                <span>Record Mic</span>
              </>
            )}
          </button>
        </div>

        <label className="rounded-2xl border border-dashed border-(--color-border-strong) hover:border-(--color-system-blue) bg-(--color-surface-muted)/40 p-6 flex flex-col items-center justify-center cursor-pointer transition-colors text-center">
          <Upload className="w-6 h-6 text-(--color-system-blue) mb-2" />
          <span className="text-sm font-semibold text-(--color-text)">
            {file ? file.name : 'Choose an audio clip (WAV, MP3, FLAC, M4A)'}
          </span>
          <span className="text-xs text-(--color-text-secondary) mt-1">
            Quiet room, one speaker · 3–30s accepted · max 10 MB
          </span>
          <input
            type="file"
            accept=".wav,.mp3,.flac,.ogg,.m4a,.webm,audio/*"
            onChange={(e) => {
              const selected = e.target.files?.[0];
              if (selected) void acceptAudioFile(selected);
            }}
            className="hidden"
          />
        </label>

        {isValidating && (
          <p className="text-xs text-(--color-system-blue) animate-pulse">
            Checking your audio clip…
          </p>
        )}

        {validationInfo?.valid && (
          <div className="space-y-3">
            <div className="px-3.5 py-2 rounded-xl bg-(--color-success-soft) border border-(--color-success)/30 text-xs text-(--color-success) flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-4 h-4" />
                Ready to clone
              </span>
              <span className="font-mono-tabular text-[11px]">{validationInfo.duration}s</span>
            </div>

            {audioPreviewUrl && (validationInfo.duration ?? 0) > 3 && (
              <div className="voicey-glass-inner rounded-2xl p-3.5 space-y-2.5">
                <audio
                  ref={previewAudioRef}
                  src={audioPreviewUrl}
                  onTimeUpdate={(e) => {
                    if (e.currentTarget.currentTime >= trimEnd) {
                      e.currentTarget.pause();
                      setIsPreviewingTrim(false);
                    }
                  }}
                  onEnded={() => setIsPreviewingTrim(false)}
                  preload="metadata"
                />
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-(--color-text)">
                    <Scissors className="w-3.5 h-3.5 text-(--color-system-blue)" />
                    Trim to cleanest 5–12s
                  </span>
                  <span className="font-mono-tabular text-(--color-system-blue) font-medium">
                    {(trimEnd - trimStart).toFixed(1)}s selected
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const audio = previewAudioRef.current;
                      if (!audio) return;
                      if (isPreviewingTrim) {
                        stopTrimPreview();
                      } else {
                        audio.currentTime = trimStart;
                        void audio
                          .play()
                          .then(() => setIsPreviewingTrim(true))
                          .catch(() => setIsPreviewingTrim(false));
                      }
                    }}
                    aria-label={isPreviewingTrim ? 'Pause trim preview' : 'Play trim preview'}
                    className="w-9 h-9 rounded-full bg-(--color-system-blue) text-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    {isPreviewingTrim ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5 ml-0.5 fill-current" />
                    )}
                  </button>
                  <div className="flex-1 flex items-center justify-between gap-0.5 h-9">
                    {(waveformBars.length > 0 ? waveformBars : Array.from({ length: 40 }, () => 10)).map(
                      (heightPx, idx, arr) => {
                        const t = ((idx + 0.5) / arr.length) * (validationInfo.duration || 1);
                        const active = t >= trimStart && t <= trimEnd;
                        return (
                          <span
                            key={idx}
                            style={{ height: `${Math.max(4, Math.min(28, heightPx))}px` }}
                            className={`flex-1 rounded-full ${active ? 'bg-(--color-system-blue)' : 'bg-(--color-border)'}`}
                          />
                        );
                      }
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-[10px] text-(--color-text-tertiary)">
                  <label className="space-y-0.5 block">
                    <span>Start ({trimStart.toFixed(1)}s)</span>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0, (validationInfo.duration ?? 3) - 3)}
                      step={0.1}
                      value={trimStart}
                      onChange={(e) => {
                        const next = parseFloat(e.target.value);
                        setTrimStart(next);
                        if (trimEnd - next < 3) {
                          setTrimEnd(Math.min(validationInfo.duration ?? 3, next + 3));
                        }
                        setUploadedR2Key(null);
                        setUploadedVoiceId(null);
                        stopTrimPreview();
                      }}
                      className="w-full h-1.5 cursor-pointer accent-(--color-system-blue)"
                    />
                  </label>
                  <label className="space-y-0.5 block">
                    <span>End ({trimEnd.toFixed(1)}s)</span>
                    <input
                      type="range"
                      min={3}
                      max={validationInfo.duration ?? 3}
                      step={0.1}
                      value={trimEnd}
                      onChange={(e) => {
                        const next = parseFloat(e.target.value);
                        setTrimEnd(next);
                        if (next - trimStart < 3) {
                          setTrimStart(Math.max(0, next - 3));
                        }
                        setUploadedR2Key(null);
                        setUploadedVoiceId(null);
                        stopTrimPreview();
                      }}
                      className="w-full h-1.5 cursor-pointer accent-(--color-system-blue)"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-(--color-text-secondary)">Voice Name</span>
            <input
              type="text"
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value)}
              placeholder="e.g. My Studio Voice"
              className="w-full rounded-xl border border-(--color-border) bg-(--color-surface-muted)/45 px-3 py-2.5 text-sm text-(--color-text) placeholder:text-(--color-text-tertiary) focus:border-(--color-system-blue) focus:outline-none"
            />
          </label>
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-(--color-text-secondary) block">Language</span>
            <CustomSelect
              value={language}
              onChange={setLanguage}
              options={LANGUAGE_OPTIONS}
              size="sm"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-(--color-text-secondary)">
              What was said? <span className="text-(--color-text-tertiary)">(optional)</span>
            </span>
            <button
              type="button"
              disabled={!file || !validationInfo?.valid || isTranscribing}
              onClick={() => void handleAutoTranscribe()}
              className="voicey-glass-pill rounded-full px-3 py-1 text-[11px] font-medium text-(--color-system-blue) disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
            >
              {isTranscribing ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Sparkles className="w-3 h-3" />
              )}
              <span>{isTranscribing ? 'Listening…' : 'Auto-fill text'}</span>
            </button>
          </div>
          <textarea
            value={referenceText}
            onChange={(e) => setReferenceText(e.target.value)}
            rows={2}
            placeholder="Leave blank to transcribe automatically on save…"
            className="w-full rounded-xl border border-(--color-border) bg-(--color-surface-muted)/45 p-3 text-sm text-(--color-text) placeholder:text-(--color-text-tertiary) focus:border-(--color-system-blue) focus:outline-none resize-y"
          />
        </div>

        <label className="rounded-2xl p-3.5 border border-(--color-border)/60 bg-(--color-surface-muted)/35 flex items-start gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={consentAcknowledged}
            onChange={(e) => setConsentAcknowledged(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-(--color-system-blue) rounded cursor-pointer"
          />
          <span className="text-xs text-(--color-text-secondary) leading-relaxed">
            <strong className="text-(--color-text) inline-flex items-center gap-1 mr-1">
              <ShieldCheck className="w-3.5 h-3.5 text-(--color-system-blue)" />
              Permission confirmed:
            </strong>
            This voice belongs to me or I have clear permission to clone it.
          </span>
        </label>

        {error && (
          <div
            role="alert"
            className="px-3.5 py-2.5 rounded-xl bg-(--color-danger-soft) border border-(--color-danger)/35 text-xs text-(--color-danger) flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="button"
            disabled={!file || !validationInfo?.valid || !voiceName.trim() || !consentAcknowledged || isSaving}
            onClick={() => void handleSave()}
            className="w-full sm:w-auto voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-6 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{isSaving ? 'Creating Voice…' : 'Save Cloned Voice'}</span>
          </button>
        </div>
      </section>

      {voices.length > 0 && (
        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-(--color-text)">Your Cloned Voices</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {voices.map((voice) => {
              const url = voice.audio_url || apiService.getVoiceAudioUrl(voice.id);
              const playing = playingId === `clone-pg:${voice.id}`;
              return (
                <div
                  key={voice.id}
                  className="voicey-glass-inner rounded-2xl p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-(--color-text) truncate">
                      {voice.name}
                    </div>
                    <div className="text-xs text-(--color-text-secondary) mt-0.5">
                      {voice.language} · {voice.duration_seconds.toFixed(1)}s
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => togglePreview(`clone-pg:${voice.id}`, url)}
                      aria-label={playing ? `Pause ${voice.name}` : `Play ${voice.name}`}
                      className="w-8 h-8 rounded-full voicey-glass-pill flex items-center justify-center text-(--color-text) cursor-pointer"
                    >
                      {playing ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5 ml-0.5 fill-current" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUseInSpeech(voice)}
                      className="voicey-glass-pill rounded-full px-3 py-1.5 text-xs font-semibold text-(--color-system-blue) inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Use</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(voice)}
                      aria-label={`Delete ${voice.name}`}
                      className="w-8 h-8 rounded-full voicey-glass-pill flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-danger) cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <ConfirmDialog
        isOpen={pendingDelete !== null}
        title={pendingDelete ? `Delete “${pendingDelete.name}”?` : 'Delete voice?'}
        description="This removes your cloned voice permanently."
        confirmLabel="Delete"
        isConfirming={isDeleting}
        onCancel={() => {
          if (!isDeleting) setPendingDelete(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
