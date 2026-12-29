import React, { useEffect, useState } from 'react';
import { Layers, History, HardDrive, Settings, BarChart3, MoreHorizontal, X, MessageCircle } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { useAppStore } from '../../stores/useAppStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useIsLocalEngine } from '../../stores/useRuntimeStore';
import { IS_DEV_MODE } from '../../config/runtime';
import { openVoiceyChat } from '../../utils/tawkChat';
import type { NavTab } from '../../types';

// ─── Vocal Waveform Icon ──────────────────────────────────────────────────────
const VocalIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    className={`${className} fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]`}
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

interface BottomTabItem {
  id: NavTab;
  label: string;
  icon: React.ReactNode;
}

export const BottomNav: React.FC = () => {
  const { activeTab, setActiveTab } = useAppStore();
  const user = useAuthStore((s) => s.user);
  const isLocalEngine = useIsLocalEngine();
  const [moreOpen, setMoreOpen] = useState(false);
  const canChat = Boolean(user) && user?.role !== 'admin';

  useEffect(() => {
    if (!moreOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [moreOpen]);

  const navItems: BottomTabItem[] = [
    { id: 'generate', label: 'Generate', icon: <VocalIcon className="w-5 h-5" /> },
    { id: 'voices',   label: 'Voices',   icon: <Layers className="w-5 h-5" /> },
    { id: 'history',  label: 'History',  icon: <History className="w-5 h-5" /> },
  ];

  const secondaryItems: BottomTabItem[] = [
    { id: 'models', label: 'Models', icon: <HardDrive className="w-5 h-5" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-5 h-5" /> },
    ...(isLocalEngine && IS_DEV_MODE ? [{ id: 'benchmark' as NavTab, label: 'Benchmark', icon: <BarChart3 className="w-5 h-5" /> }] : []),
  ];

  const isMoreActive = secondaryItems.some((item) => item.id === activeTab);
  const selectTab = (tab: NavTab) => {
    setActiveTab(tab);
    setMoreOpen(false);
  };

  return (
    <>
      <AnimatePresence>
        {moreOpen && (
          <>
            <m.button
              key="more-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="md:hidden fixed inset-0 z-40 cursor-default bg-black/25 backdrop-blur-[2px]"
              aria-label="Close more navigation"
              onClick={() => setMoreOpen(false)}
            />
            <m.div
              key="more-menu"
              role="group"
              aria-label="More destinations"
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
              className="md:hidden fixed right-3 z-50 min-w-48 origin-bottom-right rounded-[18px] voicey-glass-popover p-1.5"
              id="mobile-more-menu"
              style={{ bottom: 'calc(5rem + env(safe-area-inset-bottom))' }}
            >
              {secondaryItems.map((item) => {
                const selected = item.id === activeTab;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={[
                      'min-h-11 w-full flex items-center gap-3 rounded-full px-3.5 text-sm font-medium transition-colors',
                      selected
                        ? 'voicey-segment-active text-(--color-text)'
                        : 'text-(--color-text-secondary) hover:bg-(--color-surface-muted)/60 hover:text-(--color-text)',
                    ].join(' ')}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
              {canChat && (
                <>
                  <div className="my-1 h-px bg-(--color-border)/60" role="separator" />
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      openVoiceyChat();
                    }}
                    className="min-h-11 w-full flex items-center gap-3 rounded-full px-3.5 text-sm font-medium text-(--color-text-secondary) hover:bg-(--color-surface-muted)/60 hover:text-(--color-text) transition-colors"
                  >
                    <MessageCircle className="w-5 h-5 text-(--color-system-blue)" />
                    <span>Chat with support</span>
                  </button>
                </>
              )}
            </m.div>
          </>
        )}
      </AnimatePresence>
      <nav
        className="md:hidden fixed bottom-0 left-3 right-3 z-40 voicey-glass-nav rounded-3xl mb-[max(0.5rem,env(safe-area-inset-bottom))] px-2 py-1.5 flex items-stretch justify-around select-none"
        aria-label="Mobile navigation"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
          <button
            key={item.id}
            onClick={() => selectTab(item.id)}
            aria-current={isActive ? 'page' : undefined}
            className={[
              'flex flex-1 flex-col items-center justify-center min-w-0 min-h-11 py-1 px-1.5 rounded-lg transition-colors duration-150 active:scale-95 relative',
              isActive
                ? 'text-(--color-primary) font-bold'
                : 'text-(--color-text-tertiary) hover:text-(--color-text-secondary)',
            ].join(' ')}
          >
            <div className="relative">
              {item.icon}
              {isActive && (
                <m.span
                  layoutId="mobile-bottom-nav-dot"
                  transition={{ type: 'spring', bounce: 0, duration: 0.24 }}
                  className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1 rounded-full bg-(--color-primary)"
                />
              )}
            </div>
            <span className="text-xs mt-1 tracking-tight leading-none">
              {item.label}
            </span>
          </button>
          );
        })}
        <button
          type="button"
          data-tour="nav-more"
          onClick={() => setMoreOpen((open) => !open)}
          aria-expanded={moreOpen}
          aria-current={isMoreActive ? 'page' : undefined}
          className={`flex flex-1 flex-col items-center justify-center min-w-0 min-h-11 py-1 px-1.5 rounded-lg transition-colors ${isMoreActive || moreOpen ? 'text-(--color-primary) font-bold' : 'text-(--color-text-tertiary)'}`}
        >
          {moreOpen ? <X className="w-5 h-5" /> : <MoreHorizontal className="w-5 h-5" />}
          <span className="text-xs mt-1 leading-none">More</span>
        </button>
      </nav>
    </>
  );
};
