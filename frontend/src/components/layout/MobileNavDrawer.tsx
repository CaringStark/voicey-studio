import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import {
  BarChart3,
  Cloud,
  CreditCard,
  History,
  Laptop,
  Layers,
  MessageCircle,
  Mic,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { IS_DESKTOP_TARGET, IS_DEV_MODE } from '../../config/runtime';
import { useAppStore } from '../../stores/useAppStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useBillingStore } from '../../stores/useBillingStore';
import { useIsLocalEngine, useRuntimeStore } from '../../stores/useRuntimeStore';
import type { NavTab } from '../../types';
import { openVoiceyChat } from '../../utils/tawkChat';
import { BrandLogo } from '../common/BrandLogo';
import { SegmentedPill } from '../web/SegmentedPill';

const VoiceyIcon: React.FC = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    className="w-4 h-4 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
    aria-hidden="true"
  >
    <path d="M2 10v4" />
    <path d="M6 6v12" />
    <path d="M10 3v18" />
    <path d="M14 7v10" />
    <path d="M18 5v14" />
    <path d="M22 10v4" />
  </svg>
);

interface MobileNavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MobileNavDrawer: React.FC<MobileNavDrawerProps> = ({ isOpen, onClose }) => {
  const { activeTab, setActiveTab } = useAppStore();
  const user = useAuthStore((s) => s.user);
  const openTopUp = useBillingStore((s) => s.openTopUp);
  const isLocalEngine = useIsLocalEngine();
  const setWorkspaceMode = useRuntimeStore((s) => s.setWorkspaceMode);
  const canChat = Boolean(user) && user?.role !== 'admin';

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const navigateTo = (tab: NavTab) => {
    setActiveTab(tab);
    onClose();
  };

  const mainItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'generate', label: 'Text-to-Speech', icon: <VoiceyIcon /> },
    { id: 'voices', label: 'Voice Library', icon: <Layers className="w-4 h-4" /> },
    { id: 'history', label: 'History', icon: <History className="w-4 h-4" /> },
  ];

  const createItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'voice_clone', label: 'Voice Clone', icon: <Mic className="w-4 h-4" /> },
    { id: 'voice_design', label: 'Voice Design', icon: <Sparkles className="w-4 h-4" /> },
  ];

  const workspaceOptions = [
    { value: 'cloud', label: 'Cloud', icon: <Cloud className="w-3 h-3 text-(--color-system-blue)" /> },
    { value: 'local', label: 'Local GPU', icon: <Laptop className="w-3 h-3 text-(--color-system-blue)" /> },
  ] as const;

  const renderItem = (item: { id: NavTab; label: string; icon: React.ReactNode }) => {
    const active = activeTab === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => navigateTo(item.id)}
        aria-current={active ? 'page' : undefined}
        className={[
          'w-full flex items-center gap-3 px-3.5 py-2.5 rounded-full text-[13px] font-medium transition-colors cursor-pointer',
          active
            ? 'voicey-segment-active text-(--color-text) font-semibold'
            : 'text-(--color-text-secondary) hover:bg-(--color-surface-muted)/55 hover:text-(--color-text)',
        ].join(' ')}
      >
        <span className={active ? 'text-(--color-system-blue)' : 'text-(--color-text-tertiary)'}>
          {item.icon}
        </span>
        <span>{item.label}</span>
      </button>
    );
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <m.div
            key="drawer-scrim"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 voicey-dialog-scrim"
          />

          <m.aside
            key="drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
            className="relative z-10 w-68 max-w-[78vw] h-full voicey-dialog-surface border-r border-(--color-border)/60 flex flex-col"
            style={{
              paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
              paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
            }}
          >
            <div className="px-4 pb-3.5 border-b border-(--color-border)/50 flex items-center justify-between gap-2">
              <BrandLogo variant="wordmark" size="sm" />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close navigation menu"
                className="w-8 h-8 rounded-full voicey-glass-pill flex items-center justify-center text-(--color-text-secondary) cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              <div className="space-y-1">{mainItems.map(renderItem)}</div>

              {!isLocalEngine && (
                <div className="space-y-1">
                  <div className="px-3.5 pb-1 text-[11px] font-medium text-(--color-text-tertiary)">
                    Create
                  </div>
                  {createItems.map(renderItem)}
                </div>
              )}

              {isLocalEngine && IS_DEV_MODE && (
                <div className="space-y-1">
                  {renderItem({
                    id: 'benchmark',
                    label: 'Benchmark',
                    icon: <BarChart3 className="w-4 h-4" />,
                  })}
                </div>
              )}
            </nav>

            <div className="px-3 pt-3 border-t border-(--color-border)/50 space-y-2">
              {IS_DESKTOP_TARGET && (
                <SegmentedPill
                  ariaLabel="Workspace compute mode"
                  options={workspaceOptions}
                  value={isLocalEngine ? 'local' : 'cloud'}
                  onChange={(next) => {
                    setWorkspaceMode(next);
                    onClose();
                  }}
                  layoutId="drawer-workspace-pill"
                  fullWidth
                  className="text-[11px]"
                />
              )}

              {renderItem({
                id: 'settings',
                label: 'Settings',
                icon: <Settings className="w-4 h-4" />,
              })}

              {canChat && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openVoiceyChat();
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-full text-[13px] font-medium text-(--color-text-secondary) hover:bg-(--color-surface-muted)/55 hover:text-(--color-text) cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 text-(--color-text-tertiary)" />
                  <span>Support Chat</span>
                </button>
              )}

              {!isLocalEngine && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openTopUp();
                  }}
                  className="w-full voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-4 py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer mt-1"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Top Up Credits</span>
                </button>
              )}
            </div>
          </m.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
