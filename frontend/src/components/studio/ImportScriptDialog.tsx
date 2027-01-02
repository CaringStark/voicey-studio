import React, { useRef, useState } from 'react';
import { FileText, FileUp, Loader2, Users, X } from 'lucide-react';
import { getPresetSpeakersByEngine, type ParseScriptResponse } from '../../../../shared';
import { apiService } from '../../services/api';
import { useToastStore } from '../../stores/useToastStore';
import { useWorkspaceStore, type BlockTemplateSeed } from '../../stores/useWorkspaceStore';
import { SwipeableDialog } from '../common/SwipeableDialog';

interface ImportScriptDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ImportScriptDialog: React.FC<ImportScriptDialogProps> = ({ isOpen, onClose }) => {
  const loadBlocksFromSeeds = useWorkspaceStore((s) => s.loadBlocksFromSeeds);
  const { showToast } = useToastStore();

  const [rawText, setRawText] = useState('');
  const [stripDescriptions, setStripDescriptions] = useState(true);
  const [isParsing, setIsParsing] = useState(false);
  const [preview, setPreview] = useState<ParseScriptResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const reset = () => {
    setRawText('');
    setPreview(null);
    setError(null);
    setIsParsing(false);
  };

  const handleClose = () => {
    if (isParsing) return;
    reset();
    onClose();
  };

  const handleFileSelected = async (file: File) => {
    if (file.size > 1024 * 1024) {
      setError('Keep script files under 1 MB.');
      return;
    }
    try {
      const content = await file.text();
      setRawText(content.slice(0, 15_000));
      setPreview(null);
      setError(null);
    } catch {
      setError('Could not read this file. Try a plain .txt or .md script.');
    }
  };

  const handleParse = async () => {
    const clean = rawText.trim();
    if (!clean) {
      setError('Paste or upload a script first.');
      return;
    }
    setIsParsing(true);
    setError(null);
    try {
      const parsed = await apiService.parseImportedScript({
        raw_text: clean,
        strip_descriptions: stripDescriptions,
      });
      setPreview(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not parse script.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleApply = () => {
    if (!preview || preview.blocks.length === 0) return;

    const presets = getPresetSpeakersByEngine('gemini_38_flash');
    const speakerMap = new Map<string, (typeof presets)[number]>();
    preview.speakers.forEach((label, idx) => {
      speakerMap.set(label, presets[idx % presets.length]!);
    });

    const seeds: BlockTemplateSeed[] = preview.blocks.map((block) => {
      const assigned = speakerMap.get(block.speaker_label) ?? presets[0]!;
      return {
        speakerLabel: block.speaker_label,
        text: block.text,
        engine: assigned.engine,
        speakerId: assigned.id,
        voiceName: assigned.name,
        language: 'English',
      };
    });

    loadBlocksFromSeeds(seeds);
    showToast({
      type: 'success',
      title: 'Script imported',
      message: `${seeds.length} dialogue blocks across ${preview.speakers.length} speaker(s).`,
    });
    handleClose();
  };

  return (
    <SwipeableDialog
      isOpen={isOpen}
      onClose={handleClose}
      disableClose={isParsing}
      maxWidthClass="max-w-xl"
      ariaLabelledBy="import-script-title"
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="import-script-title"
              className="text-base font-semibold text-(--color-text)"
            >
              Import Script
            </h3>
            <p className="text-xs text-(--color-text-secondary) mt-0.5">
              Paste multi-speaker dialogue or upload a .txt / .md file to split into speaker blocks.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close import dialog"
            className="w-8 h-8 rounded-full voicey-glass-pill flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="voicey-glass-pill rounded-full px-3.5 py-1.5 text-xs font-medium text-(--color-text) inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5 text-(--color-system-blue)" />
            <span>Upload .txt / .md</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,text/plain,text/markdown"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFileSelected(file);
              e.target.value = '';
            }}
          />

          <label className="inline-flex items-center gap-2 text-xs text-(--color-text-secondary) cursor-pointer select-none">
            <input
              type="checkbox"
              checked={stripDescriptions}
              onChange={(e) => {
                setStripDescriptions(e.target.checked);
                setPreview(null);
              }}
              className="accent-(--color-system-blue)"
            />
            <span>Strip (stage directions)</span>
          </label>
        </div>

        <textarea
          value={rawText}
          onChange={(e) => {
            setRawText(e.target.value);
            setPreview(null);
          }}
          rows={6}
          maxLength={15_000}
          placeholder={`Host: Welcome back everyone!\nGuest: Thanks for having me (smiles warmly).`}
          className="w-full rounded-2xl border border-(--color-border) bg-(--color-surface-muted)/45 p-3.5 text-sm text-(--color-text) placeholder:text-(--color-text-tertiary) focus:border-(--color-system-blue) focus:outline-none resize-y min-h-36"
        />

        {error && (
          <p className="text-xs text-(--color-danger) bg-(--color-danger-soft) rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        {preview && (
          <div className="voicey-glass-inner rounded-2xl p-3.5 space-y-2.5 max-h-48 overflow-y-auto">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-(--color-text) inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-(--color-system-blue)" />
                <span>
                  {preview.speakers.length} speaker(s) · {preview.blocks.length} block(s)
                </span>
              </span>
              <span className="text-[11px] text-(--color-text-tertiary)">
                {preview.method === 'deterministic' ? 'Instant parse' : 'Smart split'}
              </span>
            </div>
            <div className="space-y-1.5">
              {preview.blocks.slice(0, 6).map((b, idx) => (
                <div key={idx} className="text-xs text-(--color-text-secondary) flex gap-2">
                  <span className="font-semibold text-(--color-text) shrink-0">
                    {b.speaker_label}:
                  </span>
                  <span className="line-clamp-1">{b.text}</span>
                </div>
              ))}
              {preview.blocks.length > 6 && (
                <div className="text-[11px] text-(--color-text-tertiary)">
                  + {preview.blocks.length - 6} more block(s)
                </div>
              )}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={handleClose}
            className="voicey-glass-pill rounded-full px-4 py-2 text-xs font-medium text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer"
          >
            Cancel
          </button>
          {preview ? (
            <button
              type="button"
              onClick={handleApply}
              className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Load into Workspace</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isParsing || !rawText.trim()}
              onClick={() => void handleParse()}
              className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isParsing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isParsing ? 'Analyzing…' : 'Detect Speakers'}</span>
            </button>
          )}
        </div>
      </div>
    </SwipeableDialog>
  );
};
