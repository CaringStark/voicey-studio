import React, { useEffect, useState } from 'react';
import { BrowserRouter, MemoryRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LazyMotion, MotionConfig, domMax } from 'motion/react';
import { Loader2 } from 'lucide-react';
import { StudioShell } from './components/layout/StudioShell';
import { ToastContainer } from './components/common/Toast';
import { WebLandingShell } from './pages/web/WebLandingShell';
import { WebAuthShell } from './pages/web/WebAuthShell';
import { WebLegalPage } from './pages/web/WebLegalPage';
import { WebAdminShell } from './pages/web/WebAdminShell';
import { setApiBaseUrl } from './services/api';
import { useAppStore } from './stores/useAppStore';
import { useAuthStore } from './stores/useAuthStore';
import { useRuntimeStore } from './stores/useRuntimeStore';
import { useThemeStore } from './stores/useThemeStore';
import { IS_DESKTOP_TARGET, getActiveApiBaseUrlForMode } from './config/runtime';

let bootSplashDismissed = false;

function dismissBootSplash(): void {
  if (bootSplashDismissed || typeof document === 'undefined') return;
  bootSplashDismissed = true;
  const el = document.getElementById('voicey-boot-splash');
  if (!el) return;
  el.style.opacity = '0';
  el.style.pointerEvents = 'none';
  window.setTimeout(() => {
    el.remove();
    delete document.documentElement.dataset.bootSplash;
  }, 260);
}

const WebStudioGuard: React.FC = () => {
  const { user, initialized } = useAuthStore();

  if (!initialized) {
    return (
      <div className="min-h-screen voicey-atmosphere text-(--color-text) flex items-center justify-center p-4">
        <div className="voicey-glass-card rounded-[20px] px-6 py-5 flex items-center gap-3 text-sm text-(--color-text-secondary)">
          <Loader2 className="w-4 h-4 animate-spin text-(--color-system-blue)" />
          <span>Restoring your session…</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <StudioShell />;
};

const DesktopApp: React.FC = () => {
  const workspaceMode = useRuntimeStore((s) => s.workspaceMode);
  const probeLocalEngine = useRuntimeStore((s) => s.probeLocalEngine);
  const { fetchHealth, initAppData, resetWorkspaceForMode } = useAppStore();
  const refreshSession = useAuthStore((s) => s.refreshSession);
  const authInitialized = useAuthStore((s) => s.initialized);
  const [probeSettled, setProbeSettled] = useState(false);
  useThemeStore();

  useEffect(() => {
    void probeLocalEngine().finally(() => {
      setProbeSettled(true);
    });

    const safetyTimer = window.setTimeout(() => {
      dismissBootSplash();
    }, 2500);
    return () => window.clearTimeout(safetyTimer);
  }, [probeLocalEngine]);

  useEffect(() => {
    setApiBaseUrl(getActiveApiBaseUrlForMode(workspaceMode));
    resetWorkspaceForMode(workspaceMode);

    if (workspaceMode === 'local') {
      void initAppData();
      void fetchHealth();
      const id = window.setInterval(() => {
        void fetchHealth();
      }, 5000);
      return () => window.clearInterval(id);
    }

    // Always restore the cloud session when entering cloud mode. `bootstrapSession` bails out
    // when `initialized` was already seeded true by a local-mode boot, which stranded users on
    // /login even though a valid refresh token was still stored.
    void refreshSession();
    return undefined;
  }, [workspaceMode, refreshSession, fetchHealth, initAppData, resetWorkspaceForMode]);

  useEffect(() => {
    if (probeSettled && (workspaceMode === 'local' || authInitialized)) {
      dismissBootSplash();
    }
  }, [probeSettled, workspaceMode, authInitialized]);

  if (workspaceMode === 'local') {
    return (
      <MemoryRouter initialEntries={['/app']}>
        <StudioShell />
        <ToastContainer />
      </MemoryRouter>
    );
  }

  return (
    <MemoryRouter initialEntries={['/app']}>
      <Routes>
        <Route path="/login" element={<WebAuthShell mode="login" />} />
        <Route path="/signup" element={<WebAuthShell mode="signup" />} />
        <Route path="/verify-email" element={<WebAuthShell mode="verify-email" />} />
        <Route path="/forgot-password" element={<WebAuthShell mode="forgot-password" />} />
        <Route path="/reset-password" element={<WebAuthShell mode="reset-password" />} />
        <Route path="/terms" element={<WebLegalPage doc="terms" />} />
        <Route path="/privacy" element={<WebLegalPage doc="privacy" />} />
        <Route path="/refunds" element={<WebLegalPage doc="refunds" />} />
        <Route path="/app/*" element={<WebStudioGuard />} />
        <Route path="/admin/*" element={<WebAdminShell />} />
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Routes>
      <ToastContainer />
    </MemoryRouter>
  );
};

const WebApp: React.FC = () => {
  const bootstrapSession = useAuthStore((s) => s.bootstrapSession);
  useThemeStore();

  useEffect(() => {
    dismissBootSplash();
    void bootstrapSession();
  }, [bootstrapSession]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<WebLandingShell />} />
        <Route path="/login" element={<WebAuthShell mode="login" />} />
        <Route path="/signup" element={<WebAuthShell mode="signup" />} />
        <Route path="/verify-email" element={<WebAuthShell mode="verify-email" />} />
        <Route path="/forgot-password" element={<WebAuthShell mode="forgot-password" />} />
        <Route path="/reset-password" element={<WebAuthShell mode="reset-password" />} />
        <Route path="/terms" element={<WebLegalPage doc="terms" />} />
        <Route path="/privacy" element={<WebLegalPage doc="privacy" />} />
        <Route path="/refunds" element={<WebLegalPage doc="refunds" />} />
        <Route path="/app/*" element={<WebStudioGuard />} />
        <Route path="/admin/*" element={<WebAdminShell />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastContainer />
    </BrowserRouter>
  );
};

export const App: React.FC = () => {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domMax}>
        {IS_DESKTOP_TARGET ? <DesktopApp /> : <WebApp />}
      </LazyMotion>
    </MotionConfig>
  );
};

export default App;
