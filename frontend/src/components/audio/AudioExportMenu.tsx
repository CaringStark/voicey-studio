import React, { useRef, useState } from 'react';
import { ChevronDown, Download, FileAudio, Loader2, Music, Volume2 } from 'lucide-react';
import type { ExportFormat } from '../../../../shared';
import { useIsLocalEngine } from '../../stores/useRuntimeStore';
import { apiService } from '../../services/api';
import { useToastStore } from '../../stores/useToastStore';
import { exportAudioBlobInBrowser } from '../../utils/audioUtils';
import { FloatingMenuPortal } from '../common/FloatingMenuPortal';

const EXPORT_FORMATS: {
  fmt: ExportFormat;
  label: string;
  note: string;
  icon: React.ReactNode;
}[] = [
  { fmt: 'wav', label: 'WAV', note: 'Lossless Master', icon: <Volume2 className="w-3.5 h-3.5" /> },
  { fmt: 'mp3', label: 'MP3', note: '192 kbps Audio', icon: <Music className="w-3.5 h-3.5" /> },
  { fmt: 'flac', label: 'FLAC', note: 'Compressed Lossless', icon: <FileAudio className="w-3.5 h-3.5" /> },
];

interface AudioExportMenuProps {
  genId: string;
  audioUrl?: string;
  stitchedBlob?: Blob | null;
  label?: string;
  speed?: number;
  disabled?: boolean;
}

export const AudioExportMenu: React.FC<AudioExportMenuProps> = ({
  genId,
  audioUrl,
  stitchedBlob = null,
  label,
  speed = 1.0,
  disabled = false,
}) => {
  const isLocalEngine = useIsLocalEngine();
  const { showToast } = useToastStore();
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const handleExport = async (fmt: ExportFormat) => {
    setOpen(false);
    setExporting(fmt);
    if (!isLocalEngine && (fmt !== 'wav' || Math.abs(speed - 1.0) >= 0.02)) {
      showToast({
        type: 'info',
        title: `Preparing ${fmt.toUpperCase()}`,
        message: 'Encoding locally in your browser…',
      });
    }
    try {
      if (stitchedBlob) {
        await exportAudioBlobInBrowser(stitchedBlob, fmt, label || 'voicey_studio', speed);
      } else {
        await apiService.exportAudio(genId, fmt, label, speed, audioUrl);
      }
      showToast({
        type: 'success',
        title: `Exported ${fmt.toUpperCase()}`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Export failed',
        message: err instanceof Error ? err.message : 'Could not export audio.',
      });
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={disabled || !!exporting || (!genId && !stitchedBlob)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="voicey-glass-pill rounded-full px-3.5 py-2 inline-flex items-center gap-1.5 text-xs font-medium text-(--color-text) hover:opacity-90 disabled:opacity-45 cursor-pointer"
      >
        {exporting ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-(--color-system-blue)" />
        ) : (
          <Download className="w-3.5 h-3.5 text-(--color-system-blue)" />
        )}
        <span>{exporting ? exporting.toUpperCase() : 'Export'}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-(--color-text-secondary) transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <FloatingMenuPortal
        open={open}
        anchorRef={triggerRef}
        onClose={() => setOpen(false)}
        align="right"
        minWidth={210}
        maxWidth={240}
      >
        <div role="menu" className="space-y-0.5">
          {EXPORT_FORMATS.map(({ fmt, label: fmtLabel, note, icon }) => (
            <button
              key={fmt}
              type="button"
              role="menuitem"
              onClick={() => void handleExport(fmt)}
              className="w-full rounded-xl px-3 py-2 text-left flex items-center gap-2.5 hover:bg-(--color-surface-muted)/50 transition-colors cursor-pointer"
            >
              <span className="text-(--color-system-blue) shrink-0">{icon}</span>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-(--color-text)">Export {fmtLabel}</div>
                <div className="text-[10px] text-(--color-text-secondary)">{note}</div>
              </div>
            </button>
          ))}
        </div>
      </FloatingMenuPortal>
    </div>
  );
};
