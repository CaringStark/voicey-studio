import React, { useEffect, useRef } from 'react';
import { TURNSTILE_SITE_KEY, IS_DEV_MODE } from '../../config/runtime';
import { useThemeStore } from '../../stores/useThemeStore';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: 'light' | 'dark' | 'auto';
          callback?: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

interface TurnstileWidgetProps {
  onVerify: (token: string) => void;
  onExpire: () => void;
  resetSignal?: number;
}

const TURNSTILE_SCRIPT_ID = 'cf-turnstile-script';

function ensureTurnstileScript(onReady: () => void): void {
  if (typeof window === 'undefined') return;
  if (window.turnstile) {
    onReady();
    return;
  }

  let script = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = TURNSTILE_SCRIPT_ID;
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }

  const handleLoad = () => onReady();
  script.addEventListener('load', handleLoad, { once: true });
}

export const TurnstileWidget: React.FC<TurnstileWidgetProps> = ({
  onVerify,
  onExpire,
  resetSignal = 0,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onVerifyRef = useRef(onVerify);
  const onExpireRef = useRef(onExpire);
  const theme = useThemeStore((s) => s.theme);

  useEffect(() => {
    onVerifyRef.current = onVerify;
    onExpireRef.current = onExpire;
  }, [onVerify, onExpire]);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    let active = true;

    const mountWidget = () => {
      if (!active || !containerRef.current || !window.turnstile) return;
      if (widgetIdRef.current) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: theme === 'obsidian' ? 'dark' : 'light',
        callback: (token) => onVerifyRef.current(token),
        'expired-callback': () => onExpireRef.current(),
        'error-callback': () => onExpireRef.current(),
      });
    };

    ensureTurnstileScript(mountWidget);

    return () => {
      active = false;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [theme]);

  useEffect(() => {
    if (resetSignal > 0 && widgetIdRef.current && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current);
    }
  }, [resetSignal]);

  if (!TURNSTILE_SITE_KEY) {
    if (!IS_DEV_MODE) return null;
    return (
      <p className="text-[11px] text-(--color-text-tertiary) text-center">
        Local dev mode: Turnstile verification activates when <code className="font-mono-tabular">VITE_TURNSTILE_SITE_KEY</code> is set.
      </p>
    );
  }

  return <div ref={containerRef} className="flex justify-center min-h-16.25" />;
};
