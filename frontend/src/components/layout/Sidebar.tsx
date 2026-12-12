import React from 'react';
import {
  History, Settings,
  Layers, BarChart3, HardDrive, Cpu, Cloud, Laptop,
} from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { useIsLocalEngine, useRuntimeStore } from '../../stores/useRuntimeStore';
import { BrandLogo } from '../common/BrandLogo';
import { IS_DESKTOP_TARGET, IS_DEV_MODE } from '../../config/runtime';
import type { NavTab } from '../../types';

// ─── Voicey Waveform Icon ────────────────────────────────────────────────────
const VoiceyIcon: React.FC = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    className="w-5 h-5 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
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

// ─── Nav Item ────────────────────────────────────────────────────────────────
interface NavItemProps {
  id: NavTab;
  label: string;
  icon: React.ReactNode;
  isActive: boolean;
  onClick: () => void;
}

const NavItem: React.FC<NavItemProps> = ({ id, label, icon, isActive, onClick }) => (
  <button
    key={id}
    onClick={onClick}
    aria-current={isActive ? 'page' : undefined}
    className={[
      'w-full flex items-center gap-3 px-3.5 py-2.5 rounded-full text-[13px] font-medium transition-all duration-150 cursor-pointer',
      isActive
        ? 'voicey-segment-active text-(--color-text) font-semibold'
        : 'text-(--color-text-secondary) hover:bg-(--color-surface-muted)/50 hover:text-(--color-text)',
    ].join(' ')}
  >
    <span
      className={[
        'shrink-0 transition-colors duration-150',
        isActive ? 'text-(--color-system-blue)' : 'text-(--color-text-tertiary)',
      ].join(' ')}
    >
      {icon}
    </span>
    {label}
  </button>
);

// ─── Consumer Engine Status Pill ─────────────────────────────────────────────
const EngineStatusPill: React.FC<{ modelLoaded: boolean; modelName: string; isLocal: boolean }> = ({
  modelLoaded,
  modelName,
  isLocal,
}) => (
  <div className="voicey-glass-inner flex items-center gap-2.5 px-3 py-2.5 rounded-[14px]">
    <span
      className={[
        'w-2 h-2 rounded-full shrink-0',
        modelLoaded ? 'bg-(--color-success)' : 'bg-(--color-warning)',
      ].join(' ')}
    />
    <div className="flex flex-col leading-none min-w-0">
      <span className="text-[11px] font-semibold text-(--color-text)">
        {modelLoaded ? (isLocal ? 'Local GPU · Ready' : 'Cloud GPU · Ready') : 'Engine Loading…'}
      </span>
      <span className="font-mono-tabular text-[10px] text-(--color-text-secondary) mt-1 truncate">
        {modelName}
      </span>
    </div>
  </div>
);

// ─── Developer Hardware Meters (owner-only, gated by IS_DEV_MODE) ────────────
const DevHardwareMeters: React.FC = () => {
  const { health } = useAppStore();

  const deviceLabel   = (health?.device || 'GPU').replace(/^NVIDIA GeForce\s+/i, '');
  const vramAllocated = health?.vram?.allocated_gb ?? 0;
  const vramReserved  = health?.vram?.reserved_gb ?? 0;
  const vramPercent   = vramReserved > 0
    ? Math.min(100, Math.round((vramAllocated / vramReserved) * 100))
    : 0;
  const cpuPercent    = Math.round(health?.cpu_percent ?? 0);
  const ramUsed       = health?.ram_used_gb ?? 0;
  const ramTotal      = health?.ram_total_gb ?? 0;
  const ramPercent    = ramTotal > 0 ? Math.min(100, Math.round((ramUsed / ramTotal) * 100)) : 0;

  return (
    <div className="mt-2 px-1 space-y-2">
      {/* VRAM Usage */}
      <div className="space-y-0.5">
        <div className="flex justify-between gap-2 text-[10px] text-(--color-text-secondary)">
          <span className="flex items-center gap-1 font-medium truncate">
            <Cpu className="w-3 h-3 text-(--color-primary) shrink-0" />
            <span className="truncate">{deviceLabel}</span>
          </span>
          <span className="font-mono text-(--color-text) shrink-0">
            {vramAllocated.toFixed(2)} GB
          </span>
        </div>
        <div className="w-full h-1.5 bg-(--color-surface-muted) rounded-full overflow-hidden">
          <div
            className="h-full bg-(--color-primary) rounded-full transition-all duration-500"
            style={{ width: `${vramPercent}%` }}
          />
        </div>
      </div>

      {/* CPU & RAM mini bars */}
      <div className="grid grid-cols-2 gap-2">
        {[
          { label: 'CPU', value: cpuPercent },
          { label: 'RAM', value: ramPercent },
        ].map(({ label, value }) => (
          <div key={label}>
            <div className="flex justify-between text-[10px] text-(--color-text-secondary) mb-0.5">
              <span>{label}</span>
              <span className="font-mono">{value}%</span>
            </div>
            <div className="w-full h-1 bg-(--color-surface-muted) rounded-full overflow-hidden">
              <div
                className="h-full bg-(--color-text-tertiary) rounded-full"
                style={{ width: `${value}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ─── Sidebar ─────────────────────────────────────────────────────────────────
export const Sidebar: React.FC = () => {
  const { activeTab, setActiveTab, health } = useAppStore();
  const isLocalEngine = useIsLocalEngine();
  const setWorkspaceMode = useRuntimeStore((s) => s.setWorkspaceMode);

  const primaryNav: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'generate', label: 'Generate', icon: <div className="w-4 h-4 flex items-center justify-center"><VoiceyIcon /></div> },
    { id: 'voices',   label: 'Voices',   icon: <Layers    className="w-4 h-4" /> },
    { id: 'history',  label: 'History',  icon: <History   className="w-4 h-4" /> },
    { id: 'models',   label: 'Models',   icon: <HardDrive className="w-4 h-4" /> },
  ];

  const devNav: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'benchmark', label: 'Benchmark', icon: <BarChart3 className="w-4 h-4" /> },
  ];

  return (
    <aside
      className="hidden md:flex w-60 shrink-0 voicey-glass-card rounded-[20px] flex-col h-full select-none"
      aria-label="Primary navigation"
    >
      {/* ── Brand ── */}
      <div
        className="px-5 py-5 border-b border-(--color-border)/50 flex flex-col items-start gap-1.5"
      >
        <BrandLogo variant="wordmark" size="md" />
        <span className="block text-[11px] text-(--color-text-secondary) font-medium tracking-wide">
          Neural Audio Studio
        </span>
      </div>

      {/* ── Primary Nav ── */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" role="navigation">
        {primaryNav.map((item) => (
          <NavItem
            key={item.id}
            id={item.id}
            label={item.label}
            icon={item.icon}
            isActive={activeTab === item.id}
            onClick={() => setActiveTab(item.id)}
          />
        ))}

        {/* Developer-only (Desktop Local GPU): Benchmark tab */}
        {isLocalEngine && IS_DEV_MODE && devNav.map((item) => (
          <NavItem
            key={item.id}
            id={item.id}
            label={item.label}
            icon={item.icon}
            isActive={activeTab === item.id}
            onClick={() => setActiveTab(item.id)}
          />
        ))}
      </nav>

      {/* ── Bottom: Engine Switcher (Desktop) + Engine Status + Dev Meters + Settings ── */}
      <div className="px-3 pb-4 pt-3 border-t border-(--color-border) space-y-2">
        {IS_DESKTOP_TARGET && (
          <div
            role="group"
            aria-label="Workspace compute mode"
            className="voicey-glass-pill rounded-full p-1 grid grid-cols-2 gap-1 text-[11px] font-medium"
          >
            <button
              type="button"
              onClick={() => setWorkspaceMode('cloud')}
              className={[
                'rounded-full py-1.5 px-2 inline-flex items-center justify-center gap-1 transition-all cursor-pointer',
                !isLocalEngine
                  ? 'voicey-segment-active text-(--color-text) font-semibold'
                  : 'text-(--color-text-secondary) hover:text-(--color-text)',
              ].join(' ')}
            >
              <Cloud className="w-3 h-3 text-(--color-system-blue)" />
              <span>Cloud</span>
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceMode('local')}
              className={[
                'rounded-full py-1.5 px-2 inline-flex items-center justify-center gap-1 transition-all cursor-pointer',
                isLocalEngine
                  ? 'voicey-segment-active text-(--color-text) font-semibold'
                  : 'text-(--color-text-secondary) hover:text-(--color-text)',
              ].join(' ')}
            >
              <Laptop className="w-3 h-3 text-(--color-system-blue)" />
              <span>Local GPU</span>
            </button>
          </div>
        )}

        <EngineStatusPill
          isLocal={isLocalEngine}
          modelLoaded={isLocalEngine ? (health?.model_loaded ?? true) : true}
          modelName={
            isLocalEngine
              ? (health?.active_model ?? 'Qwen3-TTS 0.6B')
              : 'Cloud GPU'
          }
        />

        {/* Owner-only hardware meters (Desktop Local GPU only) */}
        {isLocalEngine && IS_DEV_MODE && <DevHardwareMeters />}

        {/* Settings nav item */}
        <NavItem
          id="settings"
          label="Settings"
          icon={<Settings className="w-4 h-4" />}
          isActive={activeTab === 'settings'}
          onClick={() => setActiveTab('settings')}
        />

        <p className="text-center text-[10px] text-(--color-text-tertiary) pt-1">
          v0.1.1 Studio
        </p>
      </div>
    </aside>
  );
};
