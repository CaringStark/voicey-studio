import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  GripVertical,
  Loader2,
  MoreHorizontal,
  Pause,
  Play,
  RotateCw,
  Smile,
  Sparkles,
  Trash2,
  Undo2,
  Wand2,
  X,
} from 'lucide-react';
import { type InlineTagOption } from '../../../../shared';
import {
  isBlockDirty,
  useWorkspaceStore,
  type DialogueBlock,
} from '../../stores/useWorkspaceStore';
import { useToastStore } from '../../stores/useToastStore';
import { FloatingMenuPortal } from '../common/FloatingMenuPortal';
import { EmotionTagPopover } from './EmotionTagPopover';
import { InlineTagEditor, type InlineTagEditorHandle } from './InlineTagEditor';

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

interface DialogueBlockCardProps {
  block: DialogueBlock;
  index: number;
  totalBlocks: number;
  isSelected: boolean;
  isPlaying: boolean;
  isDragging?: boolean;
  onSelect: () => void;
  onOpenVoicePicker: () => void;
  onTogglePlay: () => void;
  onSubmitShortcut: () => void;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: () => void;
  onDragEnd: () => void;
}

export const DialogueBlockCard: React.FC<DialogueBlockCardProps> = ({
  block,
  index,
  totalBlocks,
  isSelected,
  isPlaying,
  isDragging = false,
  onSelect,
  onOpenVoicePicker,
  onTogglePlay,
  onSubmitShortcut,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}) => {
  const {
    removeBlock,
    moveBlock,
    runCasualise,
    runAutoEmotion,
    undoBlockRewrite,
    dismissUndoBanner,
    generateBlock,
    updateBlock,
    toolBusyByBlock,
    isBatchGenerating,
  } = useWorkspaceStore();
  const { showToast } = useToastStore();

  const [tagOpen, setTagOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const editorRef = useRef<InlineTagEditorHandle | null>(null);
  const tagTriggerRef = useRef<HTMLButtonElement | null>(null);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);

  const busyTool = toolBusyByBlock[block.id];
  const isGenerating = block.status === 'queued' || block.status === 'processing';
  const dirty = isBlockDirty(block);
  const pauseTagSyntax =
    block.engine === 'minimax_28_turbo' ? '[pause 0.5s]' : '[short pause]';

  const handleCasualise = async () => {
    if (!block.text.trim()) {
      showToast({ type: 'info', title: 'Write a line first' });
      return;
    }
    const before = block.text.trim();
    try {
      await runCasualise(block.id, 'conversational');
      const updated = useWorkspaceStore.getState().blocks.find((b) => b.id === block.id);
      if (updated && updated.text.trim() !== before) {
        showToast({ type: 'success', title: 'Script casualised' });
      } else {
        showToast({ type: 'info', title: 'Already sounds natural' });
      }
    } catch {
      // Surface error via workspace banner.
    }
  };

  const handleAutoEmotion = async () => {
    if (!block.text.trim()) {
      showToast({ type: 'info', title: 'Write a line first' });
      return;
    }
    const beforeText = block.text.trim();
    const beforeStyle = block.styleInstruction.trim();
    const beforeEmotion = block.emotion;
    try {
      await runAutoEmotion(block.id, 'balanced');
      const updated = useWorkspaceStore.getState().blocks.find((b) => b.id === block.id);
      if (!updated) return;
      if (updated.text.trim() !== beforeText) {
        showToast({ type: 'success', title: 'Emotions added' });
      } else if (
        updated.styleInstruction.trim() !== beforeStyle ||
        updated.emotion !== beforeEmotion
      ) {
        showToast({ type: 'success', title: 'Delivery tone updated' });
      } else {
        showToast({ type: 'info', title: 'No emotion tags added for this line' });
      }
    } catch {
      // Surface error via workspace banner.
    }
  };

  const handleRegenerate = async () => {
    setMenuOpen(false);
    if (!block.text.trim() || isGenerating || isBatchGenerating) return;
    const ok = await generateBlock(block.id);
    if (ok) {
      showToast({ type: 'success', title: `${block.voiceName} clip ready` });
    }
  };

  return (
    <article
      draggable={totalBlocks > 1}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      onClick={onSelect}
      className={[
        'rounded-[20px] p-3.5 sm:p-5 space-y-2.5 transition-all duration-150 border',
        isSelected
          ? 'voicey-glass-card border-(--color-system-blue)/40'
          : 'bg-(--color-surface-muted)/20 border-transparent hover:border-(--color-border)/55',
        isDragging ? 'opacity-60 scale-[0.99]' : '',
      ].join(' ')}
    >
      {/* Top Row: Voice Pill + Focus-only Action Toolbar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {totalBlocks > 1 && (
            <span
              title="Drag to reorder"
              aria-hidden="true"
              className="hidden sm:inline-flex text-(--color-text-tertiary) hover:text-(--color-text) cursor-grab active:cursor-grabbing p-0.5 shrink-0"
            >
              <GripVertical className="w-4 h-4" />
            </span>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
              onOpenVoicePicker();
            }}
            aria-label={`Select voice (${block.voiceName})`}
            className="voicey-glass-pill rounded-full pl-1 pr-2.5 py-1 inline-flex items-center gap-1.5 min-w-0 cursor-pointer hover:opacity-95"
          >
            <span className="w-6 h-6 rounded-full bg-(--color-primary-soft) border border-(--color-system-blue)/30 text-[10px] font-semibold text-(--color-system-blue) flex items-center justify-center shrink-0">
              {getInitials(block.voiceName)}
            </span>
            {/* On mobile, collapse the name while focused so the action pill fits on one clean row. */}
            <span
              className={[
                'text-xs font-semibold text-(--color-text) truncate max-w-36',
                isSelected ? 'hidden sm:inline' : 'inline',
              ].join(' ')}
            >
              {block.voiceName}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-(--color-text-secondary) shrink-0" />
          </button>
        </div>

        <div
          className="flex items-center gap-1.5 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          {isSelected && (
            <div className="voicey-glass-pill rounded-full p-0.5 inline-flex items-center gap-0.5">
              <button
                ref={tagTriggerRef}
                type="button"
                title="Add emotion or pause tag"
                aria-label="Add emotion or pause tag"
                onClick={() => setTagOpen((o) => !o)}
                className="group relative h-7 px-2 rounded-full text-(--color-text-secondary) hover:text-(--color-system-blue) hover:bg-(--color-surface-muted)/60 inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer transition-colors"
              >
                <Smile className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Tag</span>
                <span
                  aria-hidden="true"
                  className="md:hidden pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-30 whitespace-nowrap rounded-lg px-2 py-1 text-[10px] font-semibold voicey-glass-popover text-(--color-text) shadow-md"
                >
                  Add tag
                </span>
              </button>

              <button
                type="button"
                disabled={Boolean(busyTool) || isGenerating || !block.text.trim()}
                title="Auto-add emotions"
                aria-label="Auto-add emotions"
                onClick={() => void handleAutoEmotion()}
                className="group relative h-7 px-2 rounded-full text-(--color-text-secondary) hover:text-(--color-system-blue) hover:bg-(--color-surface-muted)/60 disabled:opacity-40 inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer transition-colors"
              >
                {busyTool === 'emotion' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-(--color-system-blue)" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span className="hidden md:inline">Auto</span>
                <span
                  aria-hidden="true"
                  className="md:hidden pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-30 whitespace-nowrap rounded-lg px-2 py-1 text-[10px] font-semibold voicey-glass-popover text-(--color-text) shadow-md"
                >
                  Auto-emotion
                </span>
              </button>

              <button
                type="button"
                disabled={Boolean(busyTool) || isGenerating || !block.text.trim()}
                title="Casualise text to sound natural"
                aria-label="Casualise text"
                onClick={() => void handleCasualise()}
                className="group relative h-7 px-2 rounded-full text-(--color-text-secondary) hover:text-(--color-system-blue) hover:bg-(--color-surface-muted)/60 disabled:opacity-40 inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer transition-colors"
              >
                {busyTool === 'casualise' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-(--color-system-blue)" />
                ) : (
                  <Wand2 className="w-3.5 h-3.5" />
                )}
                <span className="hidden md:inline">Casualise</span>
                <span
                  aria-hidden="true"
                  className="md:hidden pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-30 whitespace-nowrap rounded-lg px-2 py-1 text-[10px] font-semibold voicey-glass-popover text-(--color-text) shadow-md"
                >
                  Casualise
                </span>
              </button>

              <button
                type="button"
                title="Insert short pause"
                aria-label="Insert short pause"
                onClick={() => editorRef.current?.insertTag(pauseTagSyntax)}
                className="group relative h-7 px-2 rounded-full text-(--color-text-secondary) hover:text-(--color-system-blue) hover:bg-(--color-surface-muted)/60 inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer transition-colors"
              >
                <Pause className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Pause</span>
                <span
                  aria-hidden="true"
                  className="md:hidden pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 absolute bottom-full right-0 mb-1.5 z-30 whitespace-nowrap rounded-lg px-2 py-1 text-[10px] font-semibold voicey-glass-popover text-(--color-text) shadow-md"
                >
                  Insert pause
                </span>
              </button>
            </div>
          )}

          {block.audioUrl && (
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause line' : 'Play line'}
              className={[
                'w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0',
                isPlaying
                  ? 'bg-(--color-system-blue) text-white'
                  : 'voicey-glass-pill text-(--color-text)',
              ].join(' ')}
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5 ml-0.5 fill-current" />
              )}
            </button>
          )}

          <button
            ref={menuTriggerRef}
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="More block actions"
            className="w-8 h-8 rounded-full voicey-glass-pill flex items-center justify-center text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer shrink-0"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Inline Undo Strip */}
      {block.previousText !== null && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="rounded-xl bg-(--color-primary-soft) border border-(--color-system-blue)/25 px-3 py-1.5 flex items-center justify-between gap-2 text-xs"
        >
          <span className="text-(--color-text) font-medium">
            {block.previousActionLabel || 'Updated'}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => undoBlockRewrite(block.id)}
              className="text-(--color-system-blue) font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3 h-3" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={() => dismissUndoBanner(block.id)}
              aria-label="Dismiss"
              className="text-(--color-text-secondary) hover:text-(--color-text) cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Script Input */}
      <div className="pt-0.5">
        <InlineTagEditor
          ref={editorRef}
          value={block.text}
          engine={block.engine}
          disabled={isGenerating || Boolean(busyTool)}
          placeholder="Type [ to add emotions or pauses…"
          onFocus={onSelect}
          onChange={(nextText) => updateBlock(block.id, { text: nextText })}
          onSubmitShortcut={onSubmitShortcut}
        />
      </div>

      {/* Quiet status line — shown only when active/errored/updated */}
      {(isGenerating || block.status === 'error' || (block.status === 'completed' && !dirty)) && (
        <div className="text-[11px] font-medium flex items-center gap-1.5">
          {isGenerating && <Loader2 className="w-3 h-3 animate-spin text-(--color-system-blue)" />}
          <span
            className={
              block.status === 'error'
                ? 'text-(--color-danger)'
                : isGenerating
                  ? 'text-(--color-system-blue)'
                  : 'text-(--color-success)'
            }
          >
            {block.status === 'queued'
              ? 'Queued…'
              : block.status === 'processing'
                ? 'Generating…'
                : block.status === 'error'
                  ? block.error || 'Could not generate this line.'
                  : `Ready · ${(block.audioDurationSec ?? 0).toFixed(1)}s`}
          </span>
        </div>
      )}

      <EmotionTagPopover
        open={tagOpen}
        anchorRef={tagTriggerRef}
        engine={block.engine}
        onSelectTag={(tag: InlineTagOption) => {
          editorRef.current?.insertTag(tag.syntax);
          setTagOpen(false);
        }}
        onClose={() => setTagOpen(false)}
      />

      <FloatingMenuPortal
        open={menuOpen}
        anchorRef={menuTriggerRef}
        onClose={() => setMenuOpen(false)}
        align="right"
        minWidth={185}
        maxWidth={220}
      >
        <div className="space-y-0.5">
          <button
            type="button"
            disabled={!block.text.trim() || isGenerating || isBatchGenerating}
            onClick={() => void handleRegenerate()}
            className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-(--color-text) hover:bg-(--color-surface-muted)/60 disabled:opacity-40 inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5 text-(--color-system-blue)" />
            <span>{block.audioUrl ? 'Regenerate line' : 'Generate line'}</span>
          </button>

          {totalBlocks > 1 && (
            <>
              <button
                type="button"
                disabled={index === 0}
                onClick={() => {
                  moveBlock(index, index - 1);
                  setMenuOpen(false);
                }}
                className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-(--color-text) hover:bg-(--color-surface-muted)/60 disabled:opacity-40 inline-flex items-center gap-2 cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5 text-(--color-text-secondary)" />
                <span>Move up</span>
              </button>
              <button
                type="button"
                disabled={index === totalBlocks - 1}
                onClick={() => {
                  moveBlock(index, index + 1);
                  setMenuOpen(false);
                }}
                className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-(--color-text) hover:bg-(--color-surface-muted)/60 disabled:opacity-40 inline-flex items-center gap-2 cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5 text-(--color-text-secondary)" />
                <span>Move down</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  removeBlock(block.id);
                  setMenuOpen(false);
                }}
                className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-(--color-danger) hover:bg-(--color-danger-soft) inline-flex items-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete block</span>
              </button>
            </>
          )}
        </div>
      </FloatingMenuPortal>
    </article>
  );
};
