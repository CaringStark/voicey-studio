import React, { useState } from 'react';
import { Flag, Loader2, X } from 'lucide-react';
import { apiService } from '../../services/api';
import { useToastStore } from '../../stores/useToastStore';
import { SwipeableDialog } from '../common/SwipeableDialog';

interface ReportAudioModalProps {
  isOpen: boolean;
  targetJobId?: string;
  targetVoiceId?: string;
  itemLabel: string;
  onClose: () => void;
}

const PRESET_REASONS = [
  'Distorted or glitchy speech output',
  'Wrong language or pronunciation',
  'Suspicious or unauthorized voice clone',
  'Abusive, harassing, or harmful speech',
] as const;

const ReportAudioModalBody: React.FC<Omit<ReportAudioModalProps, 'isOpen'>> = ({
  targetJobId,
  targetVoiceId,
  itemLabel,
  onClose,
}) => {
  const { showToast } = useToastStore();
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const trimmed = reason.trim();
  const canSubmit = trimmed.length >= 5 && trimmed.length <= 500 && !submitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    setSubmitting(true);
    try {
      await apiService.createAbuseReport({
        ...(targetJobId ? { target_job_id: targetJobId } : {}),
        ...(targetVoiceId ? { target_voice_id: targetVoiceId } : {}),
        reason: trimmed,
      });
      showToast({
        type: 'success',
        title: 'Report Submitted',
        message: 'Thank you. Our team will review this audio report shortly.',
      });
      onClose();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Unable to submit report',
        message: err instanceof Error ? err.message : 'Please try again in a moment.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-(--color-warning-soft) border border-(--color-warning)/35 text-(--color-warning) flex items-center justify-center shrink-0">
              <Flag className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 id="report-audio-title" className="text-base font-semibold text-(--color-text)">
                Report Audio Issue
              </h3>
              <p className="text-xs text-(--color-text-secondary) mt-0.5 truncate" title={itemLabel}>
                Item: {itemLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close report dialog"
            className="voicey-glass-pill w-8 h-8 rounded-full flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer shrink-0 disabled:opacity-45"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <div className="text-[11px] font-medium text-(--color-text-secondary)">
            Quick-select issue type
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_REASONS.map((preset) => {
              const active = reason.trim() === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  disabled={submitting}
                  onClick={() => setReason(preset)}
                  className={[
                    'rounded-full px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                    active
                      ? 'bg-(--color-primary) text-white'
                      : 'voicey-glass-pill text-(--color-text-secondary) hover:text-(--color-text)',
                  ].join(' ')}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="report-reason-textarea"
            className="block text-[11px] font-medium text-(--color-text-secondary)"
          >
            Details (5–500 characters)
          </label>
          <textarea
            id="report-reason-textarea"
            rows={3}
            maxLength={500}
            required
            disabled={submitting}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe what went wrong with the voice or generated audio…"
            className="w-full rounded-[14px] p-3 text-xs bg-(--color-surface-muted) border border-(--color-border) text-(--color-text) placeholder:text-(--color-text-tertiary) focus:outline-none focus:border-(--color-system-blue) resize-none"
          />
          <div className="flex items-center justify-between text-[11px] text-(--color-text-tertiary)">
            <span>Reviewed directly by Voicey moderation</span>
            <span className="font-mono-tabular">{trimmed.length}/500</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-(--color-border)/50">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="voicey-glass-pill rounded-full px-4 py-2 text-xs font-medium text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer disabled:opacity-45"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="rounded-full bg-(--color-primary) hover:bg-(--color-primary-hover) text-white px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{submitting ? 'Submitting…' : 'Submit Report'}</span>
          </button>
        </div>
      </form>
  );
};

export const ReportAudioModal: React.FC<ReportAudioModalProps> = ({ isOpen, ...props }) => {
  return (
    <SwipeableDialog
      isOpen={isOpen}
      onClose={props.onClose}
      maxWidthClass="max-w-md"
      panelClassName="voicey-dialog-surface rounded-t-3xl sm:rounded-[22px] p-5 sm:p-6"
      ariaLabelledBy="report-audio-title"
    >
      <ReportAudioModalBody {...props} />
    </SwipeableDialog>
  );
};
