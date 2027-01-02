import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mic,
  Pause,
  Play,
  Scissors,
  ShieldCheck,
  Sparkles,
  Square,
  Upload,
  X,
} from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../../../../shared';
import { useIsLocalEngine } from '../../stores/useRuntimeStore';
import { apiService } from '../../services/api';
import { useAppStore } from '../../stores/useAppStore';
import { useToastStore } from '../../stores/useToastStore';
import {
  inspectAudioFileInBrowser,
  normalizeRecordedBlobToWavFile,
  trimAudioFileToWav,
} from '../../utils/audioUtils';
import { extractWaveformPeaks } from '../../utils/waveformPeaks';
import { CustomSelect, type SelectOption } from '../common/CustomSelect';
import { SwipeableDialog } from '../common/SwipeableDialog';

const LANGUAGE_OPTIONS: SelectOption[] = [...SUPPORTED_LANGUAGES];

interface ConsentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ConsentModal: React.FC<ConsentModalProps> = ({ isOpen, onClose }) => {
  const isLocalEngine = useIsLocalEngine();
  const { addVoice } = useAppStore();
  const { showToast } = useToastStore();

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

  // In-browser microphone capture + live VU ring telemetry (zero per-frame re-renders)
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [waveformBars, setWaveformBars] = useState<number[]>([]);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [isPreviewingTrim, setIsPreviewingTrim] = useState(false);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const micPulseRef = useRef<HTMLSpanElement | null>(null);
  const micRafRef = useRef<number | null>(null);
  const micAudioCtxRef = useRef<AudioContext | null>(null);

  const teardownMicAnalyser = () => {
    if (micRafRef.current !== null) {
      window.cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    if (micPulseRef.current) {
      micPulseRef.current.style.transform = 'scale(1)';
      micPulseRef.current.style.opacity = '0';
    }
    if (micAudioCtxRef.current && micAudioCtxRef.current.state !== 'closed') {
      void micAudioCtxRef.current.close().catch(() => {});
      micAudioCtxRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      teardownMicAnalyser();
    };
  }, []);

  useEffect(() => {
    if (!audioPreviewUrl) return;
    const controller = new AbortController();
    void extractWaveformPeaks(audioPreviewUrl, 36, controller.signal).then((bars) => {
      if (!controller.signal.aborted) {
        setWaveformBars(bars);
      }
    });
    return () => {
      controller.abort();
      URL.revokeObjectURL(audioPreviewUrl);
    };
  }, [audioPreviewUrl]);

  const stopTrimPreview = () => {
    previewAudioRef.current?.pause();
    setIsPreviewingTrim(false);
  };

  const toggleTrimPreview = () => {
    const audio = previewAudioRef.current;
    if (!audio || !audioPreviewUrl) return;
    if (isPreviewingTrim) {
      stopTrimPreview();
      return;
    }
    audio.currentTime = trimStart;
    void audio
      .play()
      .then(() => setIsPreviewingTrim(true))
      .catch(() => setIsPreviewingTrim(false));
  };

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  const resetForm = () => {
    stopTrimPreview();
    setFile(null);
    setAudioPreviewUrl(null);
    setWaveformBars([]);
    setTrimStart(0);
    setTrimEnd(0);
    setUploadedR2Key(null);
    setUploadedVoiceId(null);
    setVoiceName('');
    setLanguage('English');
    setReferenceText('');
    setConsentAcknowledged(false);
    setValidationInfo(null);
    setError(null);
    setRecordSeconds(0);
  };

  const handleClose = () => {
    if (isSaving || isRecording) return;
    stopTrimPreview();
    setError(null);
    onClose();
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
      const res = isLocalEngine
        ? await apiService.validateVoiceAudio(selected)
        : await inspectAudioFileInBrowser(selected);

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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      void acceptAudioFile(selected);
    }
  };

  const startRecording = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Microphone capture is unavailable in this browser. Upload an audio file instead.');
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
        teardownMicAnalyser();
        stream.getTracks().forEach((t) => t.stop());
        const rawBlob = new Blob(recordChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        try {
          const wavFile = await normalizeRecordedBlobToWavFile(
            rawBlob,
            `voice_recording_${Date.now()}.wav`
          );
          await acceptAudioFile(wavFile);
          if (!voiceName) setVoiceName('My Recorded Voice');
        } catch {
          setError('Could not process microphone recording. Try uploading a WAV/MP3 clip.');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordSeconds(0);
      setIsRecording(true);

      // Drive real-time mic VU pulse ring via direct transform writes (zero re-renders)
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          const ctx = new AudioCtx();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          analyser.smoothingTimeConstant = 0.72;
          source.connect(analyser);
          micAudioCtxRef.current = ctx;

          const bins = new Uint8Array(analyser.frequencyBinCount);
          let smoothLevel = 0;
          const tickVu = () => {
            if (!micAudioCtxRef.current) return;
            analyser.getByteTimeDomainData(bins);
            let sumSq = 0;
            for (let i = 0; i < bins.length; i++) {
              const norm = ((bins[i] ?? 128) - 128) / 128;
              sumSq += norm * norm;
            }
            const rms = Math.min(1, Math.sqrt(sumSq / Math.max(1, bins.length)) * 3.4);
            smoothLevel += (rms - smoothLevel) * 0.35;
            if (micPulseRef.current) {
              const scale = 1 + smoothLevel * 0.48;
              micPulseRef.current.style.transform = `scale(${scale.toFixed(3)})`;
              micPulseRef.current.style.opacity = `${Math.min(0.65, 0.16 + smoothLevel * 0.55).toFixed(2)}`;
            }
            micRafRef.current = window.requestAnimationFrame(tickVu);
          };
          micRafRef.current = window.requestAnimationFrame(tickVu);
        } catch {
          // Safe silent fallback if Web Audio fails during mic capture
        }
      }
    } catch {
      teardownMicAnalyser();
      setError('Microphone permission denied. Enable mic access or upload an audio file.');
    }
  };

  const stopRecording = () => {
    setIsRecording(false);
    teardownMicAnalyser();
    mediaRecorderRef.current?.stop();
  };

  const resolvePreparedAudio = async (): Promise<{
    preparedFile: File;
    duration: number;
    sampleRate: number;
  }> => {
    if (!file) throw new Error('Select or record an audio sample first.');
    const fullDuration = validationInfo?.duration ?? 0;
    const isTrimmed =
      fullDuration > 3 && (trimStart > 0.1 || (trimEnd > 0 && fullDuration - trimEnd > 0.1));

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
      duration: fullDuration || 5,
      sampleRate: validationInfo?.sample_rate || 24000,
    };
  };

  const ensureCloudUploaded = async (): Promise<{
    r2Key: string;
    voiceId?: string;
    duration: number;
    sampleRate: number;
  }> => {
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
    if (!file) return;
    setIsTranscribing(true);
    setError(null);

    try {
      const res = isLocalEngine
        ? await (async () => {
            const { preparedFile } = await resolvePreparedAudio();
            return apiService.transcribeAudio(preparedFile);
          })()
        : await (async () => {
            const { r2Key } = await ensureCloudUploaded();
            return apiService.transcribeCloudVoice(r2Key);
          })();

      setReferenceText(res.transcript);
      if (res.detected_language) {
        const match = LANGUAGE_OPTIONS.find(
          (opt) => opt.value.toLowerCase() === res.detected_language.toLowerCase()
        );
        if (match) setLanguage(match.value);
      }

      showToast({
        type: 'success',
        title: 'Whisper Transcript Ready',
        message: `${res.detected_language || 'Speech'} · ${res.transcript.length} chars`,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Auto-transcribe failed. You can still type the transcript manually.';
      setError(msg);
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleSave = async () => {
    if (!file || !validationInfo?.valid || !voiceName.trim() || !consentAcknowledged) {
      setError('Provide a valid 3–30s voice clip, name, and consent acknowledgement.');
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const newVoice = isLocalEngine
        ? await (async () => {
            const { preparedFile } = await resolvePreparedAudio();
            return apiService.saveReferenceVoice(
              voiceName.trim(),
              language,
              consentAcknowledged,
              preparedFile,
              referenceText
            );
          })()
        : await (async () => {
            const { r2Key, voiceId, duration, sampleRate } = await ensureCloudUploaded();
            return apiService.createCloudVoice({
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
          })();

      await addVoice(newVoice);
      showToast({
        type: 'success',
        title: 'Voice Profile Saved',
        message: `"${newVoice.name}" is ready in Voice Clone mode.`,
      });
      resetForm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save voice profile.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SwipeableDialog
      isOpen={isOpen}
      onClose={handleClose}
      disableClose={isSaving || isRecording}
      maxWidthClass="max-w-lg"
      panelClassName="voicey-dialog-surface rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4"
      ariaLabelledBy="add-voice-title"
    >
      <div className="flex items-center justify-between border-b border-(--color-border)/50 pb-3.5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-(--color-primary-soft) border border-(--color-system-blue)/30 text-(--color-system-blue) flex items-center justify-center">
            <Mic className="w-4 h-4" />
          </div>
          <div>
            <h3 id="add-voice-title" className="text-base font-semibold text-(--color-text)">
              Clone a Voice Profile
            </h3>
            <p className="text-xs text-(--color-text-secondary)">
              {isLocalEngine
                ? 'Best results: 5–12 seconds of clean speech with no noise or pauses.'
                : 'Instant voice clone — works automatically with Natural & Expressive delivery.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClose}
          disabled={isSaving || isRecording}
          aria-label="Close modal"
          className="voicey-glass-pill w-9 h-9 rounded-full flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer disabled:opacity-45"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Upload OR Record */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-(--color-text-secondary)">Voice Sample</span>
          <div className="relative inline-flex items-center justify-center">
            <span
              ref={micPulseRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full bg-(--color-danger)/35 opacity-0 transition-none"
            />
            <button
              type="button"
              onClick={isRecording ? stopRecording : startRecording}
              className={[
                'relative z-10 rounded-full px-3 py-1 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer active:scale-95',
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
        </div>

          <label className="rounded-2xl border border-dashed border-(--color-border-strong) hover:border-(--color-system-blue) bg-(--color-surface-muted)/40 p-4 flex flex-col items-center justify-center cursor-pointer transition-colors text-center">
            <Upload className="w-6 h-6 text-(--color-system-blue) mb-1.5" />
            <span className="text-xs font-semibold text-(--color-text)">
              {file ? file.name : 'Choose an audio clip (WAV, MP3, FLAC, M4A)'}
            </span>
            <span className="text-[11px] text-(--color-text-secondary) mt-1">
              3–30s accepted (5–12s clean speech ideal) · max 10 MB
            </span>
            <input
              type="file"
              accept=".wav,.mp3,.flac,.ogg,.m4a,.webm,audio/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {isValidating && (
            <p className="text-xs text-(--color-system-blue) animate-pulse">
              Inspecting audio duration and sample rate…
            </p>
          )}

          {validationInfo?.valid && (
            <div className="space-y-2">
              <div className="px-3.5 py-2 rounded-xl bg-(--color-success-soft) border border-(--color-success)/30 text-xs text-(--color-success) flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  Audio verified
                </span>
                <span className="font-mono-tabular text-[11px]">
                  {validationInfo.duration}s · {validationInfo.sample_rate} Hz
                </span>
              </div>

              {audioPreviewUrl && (validationInfo.duration ?? 0) > 3 && (
                <div className="voicey-glass-inner rounded-2xl p-3 space-y-2.5">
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

                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-(--color-text)">
                      <Scissors className="w-3.5 h-3.5 text-(--color-system-blue)" />
                      <span>Trim Clip</span>
                    </span>
                    <span className="font-mono-tabular text-(--color-text-secondary)">
                      {trimStart.toFixed(1)}s – {trimEnd.toFixed(1)}s ·{' '}
                      <strong className="text-(--color-system-blue)">
                        {(trimEnd - trimStart).toFixed(1)}s
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={toggleTrimPreview}
                      aria-label={isPreviewingTrim ? 'Pause trimmed preview' : 'Play trimmed preview'}
                      className="w-8 h-8 rounded-full bg-(--color-system-blue) text-white flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      {isPreviewingTrim ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5 ml-0.5 fill-current" />
                      )}
                    </button>

                    <div className="flex-1 flex items-center justify-between gap-0.5 h-8">
                      {(waveformBars.length > 0 ? waveformBars : Array.from({ length: 36 }, () => 10)).map(
                        (heightPx, idx, arr) => {
                          const totalDur = validationInfo.duration || 1;
                          const t = ((idx + 0.5) / arr.length) * totalDur;
                          const inWindow = t >= trimStart && t <= trimEnd;
                          return (
                            <span
                              key={idx}
                              style={{ height: `${Math.max(4, Math.min(26, heightPx))}px` }}
                              className={[
                                'flex-1 rounded-full transition-colors duration-100',
                                inWindow ? 'bg-(--color-system-blue)' : 'bg-(--color-border)',
                              ].join(' ')}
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

              {(trimEnd - trimStart) > 15 && (
                <div className="px-3 py-2 rounded-xl bg-(--color-warning-soft) border border-(--color-warning)/30 text-[11px] leading-relaxed text-(--color-warning) flex items-start gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    Clips over 15s are more sensitive to pauses or background noise. Trim to 5–12s of continuous speech for the cleanest clone.
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Transcript + Auto-Transcribe */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-(--color-text-secondary)">
              Reference Transcript{' '}
              <span className="text-(--color-text-tertiary)">
                {isLocalEngine ? '(recommended)' : '(blank auto-transcribes on save)'}
              </span>
            </label>
            <button
              type="button"
              onClick={handleAutoTranscribe}
              disabled={!file || isTranscribing || !validationInfo?.valid}
              className="voicey-glass-pill rounded-full px-2.5 py-1 text-[11px] font-medium text-(--color-system-blue) disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
            >
              {isTranscribing ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Transcribing…</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3 h-3" />
                  <span>Auto-Transcribe</span>
                </>
              )}
            </button>
          </div>

          <textarea
            value={referenceText}
            onChange={(e) => setReferenceText(e.target.value)}
            placeholder="Exact words spoken in your sample, or click Auto-Transcribe…"
            rows={2}
            className="w-full rounded-xl border border-(--color-border) bg-(--color-surface-muted)/45 p-3 text-sm text-(--color-text) placeholder:text-(--color-text-tertiary) focus:border-(--color-system-blue) focus:outline-none resize-y"
          />
        </div>

        {/* Voice Name & Language */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-(--color-text-secondary)">Profile Name</span>
            <input
              type="text"
              placeholder="e.g. Studio Narrator"
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value)}
              className="w-full rounded-xl border border-(--color-border) bg-(--color-surface-muted)/45 px-3 py-2 text-xs text-(--color-text) placeholder:text-(--color-text-tertiary) focus:border-(--color-system-blue) focus:outline-none"
            />
          </label>
          <div className="relative z-30 space-y-1">
            <span className="text-xs font-medium text-(--color-text-secondary) block">Language</span>
            <CustomSelect
              value={language}
              onChange={setLanguage}
              options={LANGUAGE_OPTIONS}
              size="sm"
            />
          </div>
        </div>

        {/* Consent Checkbox */}
        <div className="rounded-[14px] p-3 border border-(--color-border)/60 bg-(--color-surface-muted)/35 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-(--color-text)">
            <ShieldCheck className="w-3.5 h-3.5 text-(--color-system-blue)" />
            <span>Speaker Consent Requirement</span>
          </div>
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={consentAcknowledged}
              onChange={(e) => setConsentAcknowledged(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-(--color-system-blue) rounded cursor-pointer"
            />
            <span className="text-xs text-(--color-text-secondary) leading-relaxed">
              I confirm this recording belongs to me or I hold explicit authorization to clone this voice.
            </span>
          </label>
        </div>

        {error && (
          <div
            role="alert"
            className="px-3 py-2 rounded-xl bg-(--color-danger-soft) border border-(--color-danger)/35 text-xs text-(--color-danger) flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2 border-t border-(--color-border)/50">
          <button
            type="button"
            onClick={handleClose}
            className="voicey-glass-pill rounded-full px-4 py-2 text-xs font-medium text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!file || !validationInfo?.valid || !voiceName.trim() || !consentAcknowledged || isSaving}
            className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-5 py-2 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isSaving ? 'Uploading & Processing…' : 'Save Voice Profile'}</span>
          </button>
        </div>
    </SwipeableDialog>
  );
};
