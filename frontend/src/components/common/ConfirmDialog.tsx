import React, { useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { SwipeableDialog } from './SwipeableDialog';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  confirmingLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  isConfirming?: boolean;
  confirmTextMatch?: string;
  confirmInputLabel?: string;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}

const ConfirmDialogContent: React.FC<Omit<ConfirmDialogProps, 'isOpen'>> = ({
  title,
  description,
  confirmLabel = 'Delete',
  confirmingLabel = 'Deleting…',
  cancelLabel = 'Cancel',
  destructive = true,
  isConfirming = false,
  confirmTextMatch,
  confirmInputLabel,
  onCancel,
  onConfirm,
}) => {
  const [typedConfirmation, setTypedConfirmation] = useState('');

  const requiresTextMatch = Boolean(confirmTextMatch && confirmTextMatch.trim());
  const isTextMatched = !requiresTextMatch
    || typedConfirmation.trim().toLowerCase() === confirmTextMatch!.trim().toLowerCase();

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={[
                'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border',
                destructive
                  ? 'bg-(--color-danger-soft) border-(--color-danger)/35 text-(--color-danger)'
                  : 'bg-(--color-primary-soft) border-(--color-system-blue)/35 text-(--color-system-blue)',
              ].join(' ')}
            >
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 id="confirm-dialog-title" className="text-base font-semibold text-(--color-text)">
                {title}
              </h3>
              <p
                id="confirm-dialog-description"
                className="text-xs leading-relaxed text-(--color-text-secondary) mt-1"
              >
                {description}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isConfirming}
            onClick={onCancel}
            aria-label="Close dialog"
            className="voicey-glass-pill w-8 h-8 rounded-full flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer disabled:opacity-45 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {requiresTextMatch && (
          <div className="space-y-1.5">
            <label
              htmlFor="confirm-match-input"
              className="block text-[11px] font-medium text-(--color-text-secondary)"
            >
              {confirmInputLabel || `Type "${confirmTextMatch}" to confirm`}
            </label>
            <input
              id="confirm-match-input"
              type="text"
              autoFocus
              disabled={isConfirming}
              value={typedConfirmation}
              onChange={(e) => setTypedConfirmation(e.target.value)}
              placeholder={confirmTextMatch}
              className="w-full rounded-xl px-3 py-2 text-xs bg-(--color-surface-muted) border border-(--color-border) text-(--color-text) placeholder:text-(--color-text-tertiary) focus:outline-none focus:border-(--color-danger)"
            />
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-(--color-border)/50">
          <button
            type="button"
            disabled={isConfirming}
            onClick={onCancel}
            className="voicey-glass-pill rounded-full px-4 py-2 text-xs font-medium text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer disabled:opacity-45"
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            disabled={isConfirming || !isTextMatched}
            onClick={() => void onConfirm()}
            className={[
              'rounded-full px-4 py-2 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed',
              destructive
                ? 'bg-(--color-danger) hover:brightness-110'
                : 'bg-(--color-primary) hover:bg-(--color-primary-hover)',
            ].join(' ')}
          >
            {isConfirming && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isConfirming ? confirmingLabel : confirmLabel}</span>
          </button>
        </div>
      </div>
  );
};

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({ isOpen, ...props }) => {
  return (
    <SwipeableDialog
      isOpen={isOpen}
      onClose={props.onCancel}
      disableClose={props.isConfirming}
      role="alertdialog"
      maxWidthClass="max-w-md"
      panelClassName="voicey-dialog-surface rounded-t-3xl sm:rounded-[22px] p-5 sm:p-6"
      ariaLabelledBy="confirm-dialog-title"
      ariaDescribedBy="confirm-dialog-description"
    >
      <ConfirmDialogContent {...props} />
    </SwipeableDialog>
  );
};
