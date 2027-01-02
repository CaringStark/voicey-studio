import React, { useEffect, useState } from 'react';
import { SegmentedPill } from '../components/web/SegmentedPill';
import {
  CheckCircle2,
  Cloud,
  CreditCard,
  FileAudio,
  HardDrive,
  Laptop,
  Loader2,
  Moon,
  Music,
  Play,
  ReceiptText,
  RefreshCw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { ExportFormat } from '../../../shared';
import { BillingHistoryPanel } from '../components/billing/BillingHistoryPanel';
import { PromoRedeemBox } from '../components/billing/PromoRedeemBox';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { IS_DESKTOP_TARGET, IS_DEV_MODE } from '../config/runtime';
import { apiService } from '../services/api';
import { useAppStore } from '../stores/useAppStore';
import { useAuthStore } from '../stores/useAuthStore';
import { useBillingStore } from '../stores/useBillingStore';
import { useIsLocalEngine, useRuntimeStore } from '../stores/useRuntimeStore';
import { useThemeStore } from '../stores/useThemeStore';
import { useToastStore } from '../stores/useToastStore';
import { useTourStore } from '../stores/useTourStore';

const fmtBytes = (bytes: number) => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
};

const Section: React.FC<{
  title: string;
  description: string;
  children: React.ReactNode;
}> = ({ title, description, children }) => (
  <section className="voicey-glass-card rounded-[20px] p-5 sm:p-6 space-y-4">
    <div className="pb-3 border-b border-(--color-border)/50">
      <h4 className="text-sm font-semibold text-(--color-text)">{title}</h4>
      <p className="text-xs text-(--color-text-secondary) mt-0.5">{description}</p>
    </div>
    {children}
  </section>
);

const DesktopStorageSection: React.FC = () => {
  const { showToast } = useToastStore();
  const clearLocalHistory = useAppStore((s) => s.clearLocalHistory);
  const [clearing, setClearing] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [stats, setStats] = useState<{
    generations_bytes: number;
    generations_count: number;
    voices_bytes: number;
    voices_count: number;
    total_bytes: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    apiService
      .getStorageStats()
      .then((data) => {
        if (active) setStats(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleClearGenerations = async () => {
    setClearing(true);
    try {
      const res = await apiService.clearGenerations();
      // The local server only deletes WAV files; drop the SQLite rows too or they return
      // as ghost history entries pointing at deleted audio.
      await clearLocalHistory();
      showToast({ type: 'success', title: 'Generations Purged', message: res.message });
      const data = await apiService.getStorageStats().catch(() => null);
      if (data) setStats(data);
      setConfirmClearOpen(false);
    } catch (e) {
      showToast({
        type: 'error',
        title: 'Storage Error',
        message: e instanceof Error ? e.message : 'Failed to clear cache',
      });
    } finally {
      setClearing(false);
    }
  };

  return (
    <Section title="Local Disk Storage" description="Manage generated audio files stored on this PC.">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="voicey-glass-inner rounded-[14px] p-3.5">
          <div className="flex items-center justify-between text-xs text-(--color-text-secondary)">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <HardDrive className="w-3.5 h-3.5 text-(--color-system-blue)" />
              Generated Audio
            </span>
            <span className="font-mono-tabular font-semibold text-(--color-text)">
              {stats ? fmtBytes(stats.generations_bytes) : '—'}
            </span>
          </div>
          <div className="text-[11px] text-(--color-text-tertiary) mt-1">
            {stats ? `${stats.generations_count} WAV file(s)` : 'Loading…'}
          </div>
        </div>

        <div className="voicey-glass-inner rounded-[14px] p-3.5">
          <div className="flex items-center justify-between text-xs text-(--color-text-secondary)">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <HardDrive className="w-3.5 h-3.5 text-(--color-success)" />
              Voice Library
            </span>
            <span className="font-mono-tabular font-semibold text-(--color-text)">
              {stats ? fmtBytes(stats.voices_bytes) : '—'}
            </span>
          </div>
          <div className="text-[11px] text-(--color-text-tertiary) mt-1">
            {stats ? `${stats.voices_count} reference sample(s)` : 'Loading…'}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <span className="text-xs text-(--color-text-tertiary)">
          Files stored in <code className="font-mono-tabular">app-data/generations/</code>
        </span>
        <button
          type="button"
          onClick={() => setConfirmClearOpen(true)}
          disabled={clearing || !stats || stats.generations_count === 0}
          className="voicey-glass-pill rounded-full px-3.5 py-1.5 text-xs font-medium text-(--color-danger) hover:bg-(--color-danger-soft) disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer"
        >
          {clearing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Trash2 className="w-3.5 h-3.5" />
          )}
          <span>Clear Local Cache</span>
        </button>
      </div>

      <ConfirmDialog
        isOpen={confirmClearOpen}
        title="Clear Local Audio Cache?"
        description="Delete all cached speech generation WAV files on this PC? Saved voice reference profiles stay safe."
        confirmLabel="Clear Local Cache"
        isConfirming={clearing}
        onCancel={() => {
          if (!clearing) setConfirmClearOpen(false);
        }}
        onConfirm={handleClearGenerations}
      />
    </Section>
  );
};

export const SettingsPage: React.FC = () => {
  const { health, history, clearCloudHistory, settingsSection, setSettingsSection, setActiveTab } =
    useAppStore();
  const { user } = useAuthStore();
  const openTopUp = useBillingStore((s) => s.openTopUp);
  const { theme, setTheme } = useThemeStore();
  const { showToast } = useToastStore();
  const startTour = useTourStore((s) => s.startTour);
  const isLocalEngine = useIsLocalEngine();
  const {
    workspaceMode,
    cloudApiUrl,
    localApiUrl,
    localEngineStatus,
    isCheckingLocalEngine,
    isStartingLocalEngine,
    setWorkspaceMode,
    setCloudApiUrl,
    setLocalApiUrl,
    probeLocalEngine,
    startLocalEngine,
  } = useRuntimeStore();

  const [defaultFormat, setDefaultFormat] = useState<ExportFormat>(
    () => (localStorage.getItem('voicey_default_format') as ExportFormat) ?? 'wav'
  );
  const [autoClear, setAutoClear] = useState<boolean>(
    () => localStorage.getItem('voicey_auto_clear_composer') === 'true'
  );
  const [cloudUrlInput, setCloudUrlInput] = useState(cloudApiUrl);
  const [localUrlInput, setLocalUrlInput] = useState(localApiUrl);
  const [savedEndpointMode, setSavedEndpointMode] = useState<'cloud' | 'local' | null>(null);
  const [clearingCloud, setClearingCloud] = useState(false);
  const [confirmClearCloudOpen, setConfirmClearCloudOpen] = useState(false);

  const handleFormatChange = (fmt: ExportFormat) => {
    setDefaultFormat(fmt);
    localStorage.setItem('voicey_default_format', fmt);
  };

  const handleToggleAutoClear = () => {
    const next = !autoClear;
    setAutoClear(next);
    localStorage.setItem('voicey_auto_clear_composer', String(next));
  };

  const handleSaveServerEndpoint = (mode: 'cloud' | 'local') => {
    const raw = mode === 'cloud' ? cloudUrlInput : localUrlInput;
    const clean = raw.trim().replace(/\/+$/, '');
    if (!clean) {
      showToast({
        type: 'error',
        title: 'Invalid endpoint',
        message: `Enter a valid ${mode === 'cloud' ? 'Cloud Server' : 'Local Python daemon'} URL.`,
      });
      return;
    }
    if (mode === 'cloud') {
      setCloudUrlInput(setCloudApiUrl(clean));
    } else {
      setLocalUrlInput(setLocalApiUrl(clean));
    }
    setSavedEndpointMode(mode);
    window.setTimeout(() => setSavedEndpointMode(null), 2500);
  };

  const handleStartLocalEngine = async () => {
    try {
      const status = await startLocalEngine();
      showToast({
        type: status.daemon_alive ? 'success' : 'info',
        title: status.daemon_alive ? 'Local GPU Daemon Ready' : 'Starting Local Python Server',
        message: status.server_dir
          ? `Server directory: ${status.server_dir}`
          : 'Waiting for local CUDA model load…',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Local Engine Unavailable',
        message: err instanceof Error ? err.message : 'Unable to launch local Python daemon.',
      });
    }
  };

  const handleClearCloudHistory = async () => {
    setClearingCloud(true);
    try {
      const msg = await clearCloudHistory();
      showToast({ type: 'success', title: 'Cloud History Cleared', message: msg });
      setConfirmClearCloudOpen(false);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not clear cloud history',
        message: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setClearingCloud(false);
    }
  };

  const activeSection = isLocalEngine ? 'general' : settingsSection;

  return (
    <div className="px-4 sm:px-8 py-5 sm:py-8 max-w-3xl mx-auto space-y-5">
      <div className="pb-3 border-b border-(--color-border)/50 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-[20px] font-semibold tracking-tight text-(--color-text)">Settings</h3>
          <p className="text-xs sm:text-sm text-(--color-text-secondary) mt-0.5">
            {activeSection === 'billing'
              ? 'Manage credit balance, top-up packs, and transaction history.'
              : 'Customize your workspace appearance, exports, and storage.'}
          </p>
        </div>

        {!isLocalEngine && (
          <SegmentedPill
            ariaLabel="Settings sections"
            layoutId="settings-section-pill"
            value={settingsSection}
            onChange={setSettingsSection}
            options={[
              {
                value: 'general',
                label: 'General',
                icon: <SlidersHorizontal className="w-3.5 h-3.5" />,
              },
              {
                value: 'billing',
                label: 'Billing and Transactions',
                icon: <ReceiptText className="w-3.5 h-3.5" />,
              },
            ]}
            className="max-w-full overflow-x-auto"
          />
        )}
      </div>

      {!isLocalEngine && activeSection === 'billing' ? (
        <div className="space-y-5">
          <Section
            title="Plan & Credit Wallet"
            description="Plan credits spend first and roll over up to 2× on renewal. Top-Up credits never expire."
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="voicey-glass-inner rounded-[14px] p-3.5 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <span className="text-(--color-text-tertiary) block text-[10px] uppercase tracking-wider font-medium">
                    Active Plan
                  </span>
                  {user?.subscription?.status === 'active' ? (
                    <>
                      <span className="text-base font-semibold text-(--color-text) block">
                        {user.subscription.plan_name}
                      </span>
                      <span className="text-[11px] text-(--color-text-secondary) block">
                        Ends{' '}
                        {new Date(user.subscription.current_period_end).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                        {user.subscription.grants_remaining > 0 && user.subscription.next_credit_grant_at
                          ? ` · next drop ${new Date(user.subscription.next_credit_grant_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
                          : ''}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-base font-semibold text-(--color-text) block">
                        Free / Pay-As-You-Go
                      </span>
                      <span className="text-[11px] text-(--color-text-secondary) block">
                        Save up to 25% per credit with a Monthly or 3-Month plan.
                      </span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => openTopUp('creator_monthly')}
                  className="self-start voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>{user?.subscription?.status === 'active' ? 'Renew / Extend' : 'Choose a Plan'}</span>
                </button>
              </div>

              <div className="voicey-glass-inner rounded-[14px] p-3.5 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <span className="text-(--color-text-tertiary) block text-[10px] uppercase tracking-wider font-medium">
                    Remaining Credits
                  </span>
                  <span className="text-base font-mono-tabular font-semibold text-(--color-system-blue) block">
                    {(user?.character_balance ?? 0).toLocaleString()} total credits
                  </span>
                  <div className="flex flex-col gap-0.5 text-[11px] font-mono-tabular text-(--color-text-secondary)">
                    <span>
                      Plan: <strong className="text-(--color-text)">{(user?.plan_credits ?? 0).toLocaleString()}</strong>
                      {user?.subscription?.status === 'active' ? ' (2× rollover)' : ''}
                    </span>
                    <span>
                      Top-Up:{' '}
                      <strong className="text-(--color-text)">
                        {(user?.topup_credits ?? user?.character_balance ?? 0).toLocaleString()}
                      </strong>{' '}
                      (never expires)
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openTopUp('topup_starter')}
                  className="self-start voicey-glass-pill rounded-full px-3.5 py-1.5 text-xs font-semibold text-(--color-text) hover:text-(--color-system-blue) inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Buy Top-Up Pack</span>
                </button>
              </div>
            </div>

            <div className="voicey-glass-inner rounded-[14px] p-3.5 flex items-center justify-between gap-3 text-xs">
              <span className="text-(--color-text-secondary) font-medium">Lifetime Usage</span>
              <span className="font-mono-tabular font-semibold text-(--color-text)">
                {(user?.total_chars_generated ?? 0).toLocaleString()} characters synthesized
              </span>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-(--color-text-secondary)">
                Redeem Promo or Beta Invite Code
              </div>
              <PromoRedeemBox compact />
            </div>
          </Section>

          <BillingHistoryPanel />
        </div>
      ) : (
        <>

      {/* Appearance Theme */}
      <Section
        title="Appearance"
        description="Switch between Dark and Light mode."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setTheme('obsidian')}
            className={[
              'rounded-2xl p-4 text-left flex items-center justify-between gap-3 transition-all cursor-pointer',
              theme === 'obsidian' ? 'voicey-glass-featured' : 'voicey-glass-inner',
            ].join(' ')}
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#090A0F] border border-white/20 flex items-center justify-center text-[#0A84FF]">
                <Moon className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-(--color-text)">Dark</div>
                <div className="text-[11px] text-(--color-text-secondary)">
                  Low-glare studio glass
                </div>
              </div>
            </div>
            {theme === 'obsidian' && (
              <CheckCircle2 className="w-4 h-4 text-(--color-system-blue) shrink-0" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setTheme('frost')}
            className={[
              'rounded-2xl p-4 text-left flex items-center justify-between gap-3 transition-all cursor-pointer',
              theme === 'frost' ? 'voicey-glass-featured' : 'voicey-glass-inner',
            ].join(' ')}
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#F5F5F7] border border-black/10 flex items-center justify-center text-[#005AB3]">
                <Sun className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-(--color-text)">Light</div>
                <div className="text-[11px] text-(--color-text-secondary)">
                  Crisp daylight milk-glass
                </div>
              </div>
            </div>
            {theme === 'frost' && (
              <CheckCircle2 className="w-4 h-4 text-(--color-system-blue) shrink-0" />
            )}
          </button>
        </div>
      </Section>

      {/* Default Audio Export */}
      <Section title="Audio Export" description="Preferred format for downloaded speech takes.">
        <div className="grid grid-cols-3 gap-2.5">
          {[
            {
              fmt: 'wav' as const,
              label: 'WAV',
              note: 'Lossless PCM',
              icon: <Volume2 className="w-3.5 h-3.5" />,
            },
            {
              fmt: 'mp3' as const,
              label: 'MP3',
              note: '192 kbps Compact',
              icon: <Music className="w-3.5 h-3.5" />,
            },
            {
              fmt: 'flac' as const,
              label: 'FLAC',
              note: 'Compressed Lossless',
              icon: <FileAudio className="w-3.5 h-3.5" />,
            },
          ].map(({ fmt, label, note, icon }) => {
            const active = defaultFormat === fmt;
            return (
              <button
                key={fmt}
                type="button"
                onClick={() => handleFormatChange(fmt)}
                className={[
                  'p-3 rounded-[14px] text-left flex flex-col gap-1 transition-all cursor-pointer',
                  active ? 'voicey-glass-featured' : 'voicey-glass-inner',
                ].join(' ')}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-(--color-text)">
                  <span className="text-(--color-system-blue)">{icon}</span>
                  <span>{label}</span>
                </div>
                <span className="text-[10px] text-(--color-text-secondary)">{note}</span>
              </button>
            );
          })}
        </div>
      </Section>

      {/* Composer Preferences */}
      <Section title="Composer" description="Control text editor behavior after generating audio.">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-xs sm:text-sm font-medium text-(--color-text)">
              Auto-clear script on generate
            </div>
            <div className="text-[11px] text-(--color-text-secondary) mt-0.5">
              Empty the script box automatically after each successful synthesis.
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleAutoClear}
            role="switch"
            aria-checked={autoClear}
            className={[
              'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200',
              autoClear ? 'bg-(--color-system-blue)' : 'bg-(--color-border-strong)',
            ].join(' ')}
          >
            <span
              className={[
                'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transition-transform duration-200',
                autoClear ? 'translate-x-5' : 'translate-x-0',
              ].join(' ')}
            />
          </button>
        </div>
      </Section>

      {/* Desktop Hybrid Mode Switcher & Server Configuration */}
      {IS_DESKTOP_TARGET && (
        <Section
          title="Desktop Engine Mode"
          description="Use hosted Cloud Studio anywhere, or switch to your private Local CUDA GPU engine."
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setWorkspaceMode('cloud')}
              className={[
                'rounded-2xl p-4 text-left flex items-center justify-between gap-3 transition-all cursor-pointer',
                workspaceMode === 'cloud' ? 'voicey-glass-featured' : 'voicey-glass-inner',
              ].join(' ')}
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-(--color-primary-soft) border border-(--color-system-blue)/35 flex items-center justify-center text-(--color-system-blue)">
                  <Cloud className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-(--color-text)">Cloud Studio</div>
                  <div className="text-[11px] text-(--color-text-secondary)">
                    Presets, Voice Design &amp; Cloud R2
                  </div>
                </div>
              </div>
              {workspaceMode === 'cloud' && (
                <CheckCircle2 className="w-4 h-4 text-(--color-system-blue) shrink-0" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setWorkspaceMode('local')}
              className={[
                'rounded-2xl p-4 text-left flex items-center justify-between gap-3 transition-all cursor-pointer',
                workspaceMode === 'local' ? 'voicey-glass-featured' : 'voicey-glass-inner',
              ].join(' ')}
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-(--color-primary-soft) border border-(--color-system-blue)/35 flex items-center justify-center text-(--color-system-blue)">
                  <Laptop className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-(--color-text)">Local GPU</div>
                  <div className="text-[11px] text-(--color-text-secondary)">
                    Offline PyTorch daemon (:8000)
                  </div>
                </div>
              </div>
              {workspaceMode === 'local' && (
                <CheckCircle2 className="w-4 h-4 text-(--color-system-blue) shrink-0" />
              )}
            </button>
          </div>

          <div className="space-y-3 pt-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-(--color-text-secondary)">
                {workspaceMode === 'cloud' ? 'Cloud Server API URL' : 'Local Python ML URL'}
              </span>
              <input
                type="url"
                value={workspaceMode === 'cloud' ? cloudUrlInput : localUrlInput}
                onChange={(e) =>
                  workspaceMode === 'cloud'
                    ? setCloudUrlInput(e.target.value)
                    : setLocalUrlInput(e.target.value)
                }
                className="voicey-field-pill w-full font-mono-tabular text-xs px-3.5 py-2.5 rounded-full text-(--color-text)"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleSaveServerEndpoint(workspaceMode)}
                className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  Save {workspaceMode === 'cloud' ? 'Cloud Endpoint' : 'Local Endpoint'}
                </span>
              </button>

              {savedEndpointMode === workspaceMode && (
                <span className="text-xs font-medium text-(--color-success) inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Saved
                </span>
              )}
            </div>

            {workspaceMode === 'local' && (
              <div className="voicey-glass-inner rounded-[14px] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5 min-w-0">
                  <div className="font-medium text-(--color-text) flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        localEngineStatus?.daemon_alive
                          ? 'bg-(--color-success)'
                          : localEngineStatus?.local_runtime_found
                            ? 'bg-(--color-warning)'
                            : 'bg-(--color-text-tertiary)'
                      }`}
                    />
                    <span>
                      {localEngineStatus?.daemon_alive
                        ? 'Local CUDA Daemon Running'
                        : localEngineStatus?.local_runtime_found
                          ? 'Local Runtime Found (Stopped)'
                          : 'No Local server-ml Folder Detected'}
                    </span>
                  </div>
                  {localEngineStatus?.server_dir && (
                    <p className="text-[11px] font-mono-tabular text-(--color-text-tertiary) truncate">
                      {localEngineStatus.server_dir}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isCheckingLocalEngine}
                    onClick={() => void probeLocalEngine()}
                    className="voicey-glass-pill rounded-full px-3 py-1.5 text-[11px] font-medium text-(--color-text) inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${isCheckingLocalEngine ? 'animate-spin' : ''}`} />
                    <span>Check</span>
                  </button>
                  {!localEngineStatus?.daemon_alive && localEngineStatus?.local_runtime_found && (
                    <button
                      type="button"
                      disabled={isStartingLocalEngine}
                      onClick={() => void handleStartLocalEngine()}
                      className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-3 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {isStartingLocalEngine ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Play className="w-3 h-3 fill-current" />
                      )}
                      <span>Start Server</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </Section>
      )}

      {/* Surface-specific Local Cache / Cloud Account */}
      {isLocalEngine ? (
        <DesktopStorageSection />
      ) : (
        <Section
          title="Cloud Account & Storage"
          description="Your verified credits and private Cloudflare R2 generation archive."
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="voicey-glass-inner rounded-[14px] p-3.5 space-y-1">
              <span className="text-(--color-text-tertiary) block text-[10px] uppercase tracking-wider font-medium">
                Account Status
              </span>
              <span className="font-medium text-(--color-text) inline-flex items-center gap-1.5">
                <ShieldCheck
                  className={`w-3.5 h-3.5 ${
                    user?.email_verified ? 'text-(--color-success)' : 'text-(--color-warning)'
                  }`}
                />
                {user?.email || 'Signed In'}
              </span>
            </div>

            <div className="voicey-glass-inner rounded-[14px] p-3.5 flex items-center justify-between gap-2">
              <div className="space-y-1">
                <span className="text-(--color-text-tertiary) block text-[10px] uppercase tracking-wider font-medium">
                  Remaining Credits
                </span>
                <span className="font-mono-tabular font-semibold text-(--color-system-blue)">
                  {(user?.character_balance ?? 0).toLocaleString()} credits
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSettingsSection('billing')}
                className="voicey-glass-pill rounded-full px-3 py-1 text-[11px] font-medium text-(--color-system-blue) hover:opacity-90 cursor-pointer shrink-0"
              >
                Transactions →
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-xs text-(--color-text-secondary)">
              {history.length} saved take(s) currently archived in private cloud storage.
            </span>
            <button
              type="button"
              disabled={clearingCloud || history.length === 0}
              onClick={() => setConfirmClearCloudOpen(true)}
              className="voicey-glass-pill rounded-full px-3.5 py-1.5 text-xs font-medium text-(--color-danger) hover:bg-(--color-danger-soft) disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer"
            >
              {clearingCloud ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>Clear History</span>
            </button>
          </div>
        </Section>
      )}

      {/* Guided Studio Tour */}
      <Section
        title="Studio Tour"
        description="A quick walkthrough of voice selection, generating, and topping up credits."
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-(--color-text-secondary) max-w-md leading-relaxed">
            Replay the six-step tour any time. It highlights the mode tabs, voice picker, script editor,
            generate button, credit top-up, and navigation.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveTab('generate');
              startTour();
            }}
            className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Replay tour</span>
          </button>
        </div>
      </Section>

      {/* About */}
      <Section title="About Voicey" description="Runtime and audio pipeline details.">
        <div className="space-y-2.5 text-xs">
          {[
            ['Application', 'Voicey Studio'],
            ['Version', 'v0.2.0'],
            [
              'Model',
              isLocalEngine ? health?.active_model || 'Qwen3-TTS 0.6B Base' : 'Qwen3-TTS + Whisper Large-v3',
            ],
            [
              'Compute',
              isLocalEngine ? health?.device || 'Local GPU / CPU' : 'Cloud GPU',
            ],
            ['Output Format', '24 kHz WAV · Browser MP3/FLAC Export'],
            [
              'Surface',
              IS_DESKTOP_TARGET
                ? isLocalEngine
                  ? IS_DEV_MODE
                    ? 'Desktop Hybrid (Developer Local GPU)'
                    : 'Desktop Hybrid (Local GPU)'
                  : 'Desktop Hybrid (Cloud Studio)'
                : 'Cloud Web / Installable PWA',
            ],
          ].map(([label, val]) => (
            <div key={label} className="flex items-center justify-between gap-4">
              <span className="text-(--color-text-tertiary)">{label}</span>
              <span className="font-medium text-(--color-text) text-right">{val}</span>
            </div>
          ))}
        </div>
      </Section>
        </>
      )}

      <ConfirmDialog
        isOpen={confirmClearCloudOpen}
        title="Clear Cloud History?"
        description="Delete all generated audio clips from your Cloud History? Cloned voice profiles and remaining character credits stay untouched."
        confirmLabel="Clear"
        isConfirming={clearingCloud}
        onCancel={() => {
          if (!clearingCloud) setConfirmClearCloudOpen(false);
        }}
        onConfirm={handleClearCloudHistory}
      />
    </div>
  );
};
