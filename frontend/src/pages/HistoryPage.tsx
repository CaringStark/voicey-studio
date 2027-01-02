import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  Flag,
  History,
  Pause,
  Play,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import {
  DEFAULT_TTS_ENGINE,
  findPresetSpeaker,
  getPresetSpeakersByEngine,
  getPublicVoiceTier,
  type PublicVoiceTier,
  type TtsEngineId,
  type TtsMode,
} from '../../../shared';
import { AudioExportMenu } from '../components/audio/AudioExportMenu';
import { ReportAudioModal } from '../components/audio/ReportAudioModal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { CustomSelect, type SelectOption } from '../components/common/CustomSelect';
import { SegmentedPill } from '../components/web/SegmentedPill';
import { useIsLocalEngine } from '../stores/useRuntimeStore';
import { useSingleAudioPreview } from '../hooks/useSingleAudioPreview';
import { getApiBaseUrl } from '../services/api';
import { useAppStore } from '../stores/useAppStore';
import { useToastStore } from '../stores/useToastStore';
import { useWorkspaceStore } from '../stores/useWorkspaceStore';

const MODE_LABELS: Record<TtsMode, string> = {
  voice_clone: 'Clone',
  custom_voice: 'Preset',
  voice_design: 'Design',
};

const MODE_FILTER_OPTIONS: { id: 'all' | TtsMode; label: string }[] = [
  { id: 'all', label: 'All Modes' },
  { id: 'voice_clone', label: 'Clone' },
  { id: 'custom_voice', label: 'Preset' },
  { id: 'voice_design', label: 'Design' },
];

const fmtDuration = (s: number) => {
  if (!Number.isFinite(s) || s <= 0) return '0.0s';
  if (s < 60) return `${s.toFixed(1)}s`;
  return `${Math.floor(s / 60)}m ${(s % 60).toFixed(0)}s`;
};

const fmtRelative = (isoStr: string) => {
  try {
    const timestamp = new Date(isoStr).getTime();
    if (Number.isNaN(timestamp)) return 'Just now';
    const diff = (Date.now() - timestamp) / 1000;
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  } catch {
    return 'Just now';
  }
};

const TIER_FILTER_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'All Tiers' },
  { value: 'Standard', label: 'Standard' },
  { value: 'Expressive', label: 'Expressive' },
  { value: 'Pro', label: 'Pro' },
];

const HistoryRow: React.FC<{
  item: ReturnType<typeof useAppStore.getState>['history'][0];
  isPlaying: boolean;
  onTogglePlay: (fullAudioUrl: string) => void;
  onOpenInStudio?: () => void;
  onDelete?: () => void;
  onReport?: () => void;
}> = ({ item, isPlaying, onTogglePlay, onOpenInStudio, onDelete, onReport }) => {
  const fullAudioUrl = item.audio_url.startsWith('http')
    ? item.audio_url
    : `${getApiBaseUrl().replace(/\/api\/v1$/, '')}${item.audio_url}`;

  return (
    <div className="flex items-start gap-3 sm:gap-4 px-4 sm:px-5 py-4 border-b border-(--color-border)/50 last:border-b-0 hover:bg-(--color-surface-muted)/30 transition-colors">
      <button
        type="button"
        onClick={() => onTogglePlay(fullAudioUrl)}
        aria-label={isPlaying ? 'Pause' : 'Play'}
        className={[
          'w-10 h-10 rounded-full flex items-center justify-center shrink-0 mt-0.5 transition-all cursor-pointer active:scale-95',
          isPlaying
            ? 'bg-(--color-system-blue) text-white'
            : 'voicey-glass-pill text-(--color-system-blue) hover:scale-105',
        ].join(' ')}
      >
        {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5 fill-current" />}
      </button>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-(--color-text) line-clamp-2" title={item.input_text}>
          {item.input_text}
        </p>
        <div className="flex items-center gap-2 mt-1.5 flex-wrap text-xs text-(--color-text-secondary)">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {fmtRelative(item.created_at)}
          </span>
          <span className="voicey-glass-pill rounded-full px-2 py-0.5 text-[11px]">
            {item.voice_name}
          </span>
          {item.mode && (
            <span className="rounded-full bg-(--color-primary-soft) border border-(--color-system-blue)/25 text-(--color-system-blue) px-2 py-0.5 text-[10px] font-medium">
              {MODE_LABELS[item.mode]}
            </span>
          )}
          {item.engine && (
            <span className="voicey-glass-pill rounded-full px-2 py-0.5 text-[10px] font-medium text-(--color-text-secondary)">
              {getPublicVoiceTier(item.engine)}
            </span>
          )}
          {typeof item.credits_charged === 'number' && (
            <span className="font-mono-tabular text-[10px] text-(--color-system-blue)">
              {item.credits_charged.toLocaleString()} cr
            </span>
          )}
          {item.language && (
            <span className="text-[11px] text-(--color-text-tertiary)">
              {item.language}
            </span>
          )}
          <span className="font-mono-tabular text-[11px] text-(--color-text-tertiary)">
            {fmtDuration(item.audio_duration)}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <AudioExportMenu
          genId={item.id}
          audioUrl={item.audio_url}
          label={item.voice_name}
        />

        {onOpenInStudio && (
          <button
            type="button"
            onClick={onOpenInStudio}
            aria-label="Open in Studio"
            title="Open in Studio workspace"
            className="voicey-glass-pill w-9 h-9 rounded-full flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-system-blue) transition-colors cursor-pointer"
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        )}

        {onReport && (
          <button
            type="button"
            onClick={onReport}
            aria-label="Report audio issue"
            title="Report audio or safety issue"
            className="voicey-glass-pill w-9 h-9 rounded-full flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-warning) transition-colors cursor-pointer"
          >
            <Flag className="w-3.5 h-3.5" />
          </button>
        )}

        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            aria-label="Delete history item"
            className="voicey-glass-pill w-9 h-9 rounded-full flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-danger) transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

export const HistoryPage: React.FC = () => {
  const isLocalEngine = useIsLocalEngine();
  const { history, setActiveTab, initAppData, deleteHistoryItem } = useAppStore();
  const { showToast } = useToastStore();
  const { playingId, toggle: toggleAudio, stop: stopAudio } = useSingleAudioPreview();
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [voiceFilter, setVoiceFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState<'all' | TtsMode>('all');
  const [tierFilter, setTierFilter] = useState<'all' | PublicVoiceTier>('all');
  const [pendingDeleteItem, setPendingDeleteItem] = useState<
    ReturnType<typeof useAppStore.getState>['history'][0] | null
  >(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [pendingReportItem, setPendingReportItem] = useState<
    ReturnType<typeof useAppStore.getState>['history'][0] | null
  >(null);

  const voiceOptions: SelectOption[] = useMemo(() => {
    const names = Array.from(new Set(history.map((h) => h.voice_name).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b)
    );
    return [
      { value: 'all', label: 'All Voices' },
      ...names.map((name) => ({ value: name, label: name })),
    ];
  }, [history]);

  const filteredHistory = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return history.filter((item) => {
      if (voiceFilter !== 'all' && item.voice_name !== voiceFilter) return false;
      if (modeFilter !== 'all' && item.mode !== modeFilter) return false;
      if (
        tierFilter !== 'all' &&
        getPublicVoiceTier(item.engine || DEFAULT_TTS_ENGINE) !== tierFilter
      ) {
        return false;
      }
      if (needle) {
        const matchText = item.input_text.toLowerCase().includes(needle);
        const matchVoice = item.voice_name.toLowerCase().includes(needle);
        const matchLang = item.language?.toLowerCase().includes(needle) ?? false;
        if (!matchText && !matchVoice && !matchLang) return false;
      }
      return true;
    });
  }, [history, searchQuery, voiceFilter, modeFilter, tierFilter]);

  const hasActiveFilter =
    searchQuery.trim().length > 0 ||
    voiceFilter !== 'all' ||
    modeFilter !== 'all' ||
    tierFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setVoiceFilter('all');
    setModeFilter('all');
    setTierFilter('all');
  };

  const handleOpenInStudio = (item: ReturnType<typeof useAppStore.getState>['history'][0]) => {
    const engine: TtsEngineId = item.engine || DEFAULT_TTS_ENGINE;
    const cleanVoiceName = item.voice_name.replace(/\s*\(Preset\)\s*$/i, '').trim();
    const matchedPreset =
      findPresetSpeaker(cleanVoiceName, engine) ?? getPresetSpeakersByEngine(engine)[0]!;

    useWorkspaceStore.getState().loadBlocksFromSeeds([
      {
        speakerLabel: 'Speaker 1',
        text: item.input_text,
        engine,
        speakerId: matchedPreset.id,
        voiceName: matchedPreset.name,
        language: item.language || matchedPreset.defaultLanguage || 'English',
      },
    ]);
    setActiveTab('generate');
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteItem) return;
    setIsDeleting(true);
    try {
      await deleteHistoryItem(pendingDeleteItem.id);
      showToast({
        type: 'success',
        title: 'Clip Deleted',
        message: 'Removed audio take from history.',
      });
      setPendingDeleteItem(null);
    } catch {
      showToast({ type: 'error', title: 'Could not delete item' });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await initAppData();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="px-4 sm:px-8 py-5 sm:py-8 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-(--color-border)/50">
        <div>
          <h3 className="text-[20px] font-semibold tracking-tight text-(--color-text)">History</h3>
          <p className="text-xs sm:text-sm text-(--color-text-secondary) mt-0.5">
            {history.length === 0
              ? 'Your synthesized audio takes will appear here.'
              : `${history.length} saved generation${history.length !== 1 ? 's' : ''}`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={refreshing}
          className="voicey-glass-pill rounded-full px-3.5 py-1.5 text-xs font-medium text-(--color-text) inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {history.length === 0 ? (
        <div className="voicey-glass-card rounded-3xl flex flex-col items-center justify-center py-16 gap-4 px-4 text-center">
          <div className="w-14 h-14 rounded-full voicey-glass-pill flex items-center justify-center">
            <History className="w-6 h-6 text-(--color-system-blue)" />
          </div>
          <div>
            <p className="font-semibold text-(--color-text)">No generations yet</p>
            <p className="text-xs sm:text-sm text-(--color-text-secondary) mt-1 max-w-sm">
              Generate speech in Synthesize and every completed clip is saved here for instant playback and export.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('generate')}
            className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-5 py-2.5 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <span>Open Synthesize</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Search & Filter Controls */}
          <div className="voicey-glass-inner rounded-[18px] p-3 flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 text-(--color-text-tertiary) absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search script, voice, or language…"
                  aria-label="Search history takes"
                  className="voicey-field-pill w-full rounded-full pl-9 pr-8 py-2 text-xs text-(--color-text) placeholder:text-(--color-text-tertiary)"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-(--color-text-tertiary) hover:text-(--color-text) p-0.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {!isLocalEngine && (
                <CustomSelect
                  value={tierFilter}
                  onChange={(value) => setTierFilter(value as 'all' | PublicVoiceTier)}
                  options={TIER_FILTER_OPTIONS}
                  size="sm"
                  className="w-full sm:w-44 shrink-0"
                />
              )}

              {voiceOptions.length > 2 && (
                <CustomSelect
                  value={voiceFilter}
                  onChange={setVoiceFilter}
                  options={voiceOptions}
                  size="sm"
                  className="w-full sm:w-48 shrink-0"
                />
              )}
            </div>

            {!isLocalEngine && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SegmentedPill
                  ariaLabel="Filter by synthesis mode"
                  layoutId="history-mode-pill"
                  value={modeFilter}
                  onChange={setModeFilter}
                  options={MODE_FILTER_OPTIONS.map((opt) => ({
                    value: opt.id,
                    label: opt.label,
                  }))}
                />

                {hasActiveFilter && (
                  <div className="flex items-center gap-2 text-[11px] text-(--color-text-secondary)">
                    <span className="font-mono-tabular">
                      {filteredHistory.length} of {history.length}
                    </span>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="text-(--color-system-blue) hover:underline font-medium cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {filteredHistory.length === 0 ? (
            <div className="voicey-glass-card rounded-3xl py-12 px-4 text-center space-y-3">
              <p className="text-sm font-semibold text-(--color-text)">No takes match your filter</p>
              <p className="text-xs text-(--color-text-secondary)">
                Try clearing your search query or switching voice and mode filters.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="voicey-glass-pill rounded-full px-4 py-1.5 text-xs font-medium text-(--color-system-blue) hover:opacity-90 cursor-pointer"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="voicey-glass-card rounded-[22px] overflow-visible">
              <AnimatePresence mode="popLayout" initial={false}>
                {filteredHistory.map((item) => (
                  <m.div
                    key={item.id}
                    layout="position"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                    className="border-b border-(--color-border)/50 last:border-b-0"
                  >
                    <HistoryRow
                      item={item}
                      isPlaying={playingId === item.id}
                      onTogglePlay={(fullUrl) =>
                        toggleAudio(item.id, fullUrl, () => {
                          showToast({
                            type: 'error',
                            title: 'Playback Error',
                            message: 'Could not stream this audio take right now.',
                          });
                        })
                      }
                      onOpenInStudio={
                        !isLocalEngine ? () => handleOpenInStudio(item) : undefined
                      }
                      onDelete={
                        !isLocalEngine
                          ? () => {
                              if (playingId === item.id) stopAudio();
                              setPendingDeleteItem(item);
                            }
                          : undefined
                      }
                      onReport={
                        !isLocalEngine
                          ? () => setPendingReportItem(item)
                          : undefined
                      }
                    />
                  </m.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        isOpen={pendingDeleteItem !== null}
        title="Delete Audio Clip?"
        description={
          pendingDeleteItem
            ? `Remove "${pendingDeleteItem.input_text.slice(0, 72)}${
                pendingDeleteItem.input_text.length > 72 ? '…' : ''
              }" (${pendingDeleteItem.voice_name}) permanently? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete Clip"
        isConfirming={isDeleting}
        onCancel={() => {
          if (!isDeleting) setPendingDeleteItem(null);
        }}
        onConfirm={handleConfirmDelete}
      />
      {!isLocalEngine && (
        <ReportAudioModal
          isOpen={pendingReportItem !== null}
          targetJobId={pendingReportItem?.id}
          itemLabel={
            pendingReportItem
              ? `${pendingReportItem.voice_name} · ${pendingReportItem.input_text.slice(0, 48)}`
              : ''
          }
          onClose={() => setPendingReportItem(null)}
        />
      )}
    </div>
  );
};
