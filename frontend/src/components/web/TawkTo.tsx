import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import type { CloudUser } from '../../../../shared';
import { IS_DESKTOP_TARGET } from '../../config/runtime';
import { useAuthStore } from '../../stores/useAuthStore';
import { useTourStore } from '../../stores/useTourStore';
import { VOICEY_OPEN_CHAT_EVENT } from '../../utils/tawkChat';

interface TawkApi {
  onLoad?: () => void;
  setAttributes?: (attrs: Record<string, string>, cb?: (err: unknown) => void) => void;
  showWidget?: () => void;
  hideWidget?: () => void;
  maximize?: () => void;
  minimize?: () => void;
  onChatMaximized?: () => void;
  onChatMinimized?: () => void;
  onChatEnded?: () => void;
  onChatHidden?: () => void;
}

declare global {
  interface Window {
    Tawk_API?: TawkApi;
    Tawk_LoadStart?: Date;
  }
}

const TAWK_PROPERTY_ID = '6b3870ee2e5bb9431c8982b7';
const TAWK_WIDGET_ID = '1kba7i9kd';
const TAWK_SCRIPT_ID = 'tawk-script';

function hideTawkBubble(): void {
  window.Tawk_API?.hideWidget?.();
}

function syncTawkIdentity(user: CloudUser | null): void {
  const api = window.Tawk_API;
  if (!api || !user) return;
  api.setAttributes?.(
    {
      name: user.email.split('@')[0] || user.email,
      email: user.email,
    },
    (err) => {
      if (err) console.warn('Tawk.to setAttributes error:', err);
    }
  );
}

export const TawkTo: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const tourActive = useTourStore((s) => s.active);
  const userRef = useRef<CloudUser | null>(user);
  const [chatOpen, setChatOpen] = useState(false);

  const eligible = !IS_DESKTOP_TARGET && Boolean(user) && user?.role !== 'admin';

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Load once for eligible (signed-in, non-admin) users on web. The default Tawk bubble is
  // always hidden; support is opened from the More menu (mobile) or the glass launcher (desktop).
  useEffect(() => {
    if (!eligible || typeof window === 'undefined') return;

    window.Tawk_API = window.Tawk_API || {};
    window.Tawk_LoadStart = window.Tawk_LoadStart || new Date();

    const api = window.Tawk_API;
    api.onLoad = () => {
      hideTawkBubble();
      syncTawkIdentity(userRef.current);
    };
    api.onChatMinimized = () => {
      hideTawkBubble();
      setChatOpen(false);
    };
    api.onChatEnded = () => {
      hideTawkBubble();
      setChatOpen(false);
    };
    api.onChatHidden = () => {
      hideTawkBubble();
      setChatOpen(false);
    };
    api.onChatMaximized = () => {
      setChatOpen(true);
    };

    if (typeof api.showWidget === 'function') {
      hideTawkBubble();
      syncTawkIdentity(userRef.current);
      return;
    }

    if (document.getElementById(TAWK_SCRIPT_ID)) return;

    const script = document.createElement('script');
    script.id = TAWK_SCRIPT_ID;
    script.async = true;
    script.src = `https://embed.tawk.to/${TAWK_PROPERTY_ID}/${TAWK_WIDGET_ID}`;
    script.charset = 'UTF-8';
    script.setAttribute('crossorigin', '*');
    document.head.appendChild(script);
  }, [eligible]);

  // Re-identify when the signed-in user changes.
  useEffect(() => {
    if (!eligible) return;
    syncTawkIdentity(user);
  }, [eligible, user]);

  // Keep the default bubble hidden for ineligible sessions (admins / signed-out shared tabs).
  useEffect(() => {
    if (eligible) return;
    hideTawkBubble();
  }, [eligible]);

  const openChat = useCallback(() => {
    const api = window.Tawk_API;
    if (!api) return;
    api.showWidget?.();
    api.maximize?.();
    setChatOpen(true);
  }, []);

  useEffect(() => {
    if (!eligible) return undefined;
    const onOpen = () => openChat();
    window.addEventListener(VOICEY_OPEN_CHAT_EVENT, onOpen);
    return () => window.removeEventListener(VOICEY_OPEN_CHAT_EVENT, onOpen);
  }, [eligible, openChat]);

  if (!eligible) return null;

  return (
    <button
      type="button"
      onClick={openChat}
      aria-label="Chat with Voicey support"
      title="Chat with support"
      className={[
        'fixed right-6 bottom-6 z-30 hidden md:inline-flex items-center gap-2 rounded-full h-11 pl-3.5 pr-4',
        'voicey-glass-pill voicey-pressable voicey-focus-ring text-xs font-semibold text-(--color-text) cursor-pointer',
        'transition-opacity duration-200',
        chatOpen || tourActive ? 'opacity-0 pointer-events-none' : 'opacity-100',
      ].join(' ')}
      aria-hidden={chatOpen || tourActive}
      tabIndex={chatOpen || tourActive ? -1 : 0}
    >
      <span className="relative inline-flex items-center justify-center">
        <MessageCircle className="w-4 h-4 text-(--color-system-blue)" />
      </span>
      <span>Support</span>
    </button>
  );
};
