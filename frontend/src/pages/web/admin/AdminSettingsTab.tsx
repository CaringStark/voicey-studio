import React, { useState } from 'react';
import { Loader2, Save, SlidersHorizontal } from 'lucide-react';
import type { AdminSettingsState, UpdateAdminSettingsRequest } from '../../../../../shared';
import { AdminPageHeader, AdminPanel } from './AdminKit';

interface AdminSettingsTabProps {
  settings: AdminSettingsState | null;
  onSaveSettings: (patch: UpdateAdminSettingsRequest) => Promise<void>;
}

const SettingsControlForm: React.FC<{
  settings: AdminSettingsState;
  onSaveSettings: (patch: UpdateAdminSettingsRequest) => Promise<void>;
}> = ({ settings, onSaveSettings }) => {
  const [registrationEnabled, setRegistrationEnabled] = useState(settings.registration_enabled);
  const [signupBonusStr, setSignupBonusStr] = useState(String(settings.signup_bonus_chars));
  const [gatewayEnabled, setGatewayEnabled] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(settings.gateways.map((g) => [g.id, g.enabled]))
  );
  const [saving, setSaving] = useState(false);

  const parsedBonus = Number.parseInt(signupBonusStr, 10);
  const bonusValid = Number.isFinite(parsedBonus) && parsedBonus >= 0 && parsedBonus <= 100_000;
  const dirty =
    registrationEnabled !== settings.registration_enabled ||
    parsedBonus !== settings.signup_bonus_chars ||
    settings.gateways.some(
      (gateway) => (gatewayEnabled[gateway.id] ?? gateway.enabled) !== gateway.enabled
    );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bonusValid || !dirty) return;
    const bonus = parsedBonus;

    setSaving(true);
    try {
      await onSaveSettings({
        registration_enabled: registrationEnabled,
        signup_bonus_chars: bonus,
        gateway_squad_enabled: gatewayEnabled.squad ?? true,
        gateway_bachs_enabled: gatewayEnabled.bachs ?? true,
        gateway_nexapay_enabled: gatewayEnabled.nexapay ?? true,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        <label className="rounded-xl border border-(--color-border)/70 bg-(--color-card-2)/60 p-4 flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-xs font-semibold text-(--color-text)">Public registration</div>
            <div className="text-[11px] text-(--color-text-secondary) mt-0.5">
              Allow new accounts via /signup
            </div>
          </div>
          <input
            type="checkbox"
            checked={registrationEnabled}
            onChange={(e) => setRegistrationEnabled(e.target.checked)}
            className="w-4 h-4 accent-(--color-primary)"
          />
        </label>

        <div className="rounded-xl border border-(--color-border)/70 bg-(--color-card-2)/60 p-4 flex items-center justify-between gap-3">
          <div>
            <label
              htmlFor="admin-signup-bonus"
              className="text-xs font-semibold text-(--color-text) block"
            >
              Verified signup bonus
            </label>
            <div className="text-[11px] text-(--color-text-secondary)">
              Starter characters granted after email check (0–100,000)
            </div>
          </div>
          <input
            id="admin-signup-bonus"
            type="number"
            min={0}
            max={100000}
            value={signupBonusStr}
            onChange={(e) => setSignupBonusStr(e.target.value)}
            className={`voicey-field-pill w-28 rounded-full px-3 py-1.5 text-right font-mono-tabular text-xs text-(--color-text) ${
              bonusValid ? '' : 'ring-1 ring-(--color-danger)'
            }`}
          />
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-semibold text-(--color-text)">Payment gateways</div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {settings.gateways.map((gateway) => {
            const enabled = gatewayEnabled[gateway.id] ?? gateway.enabled;
            return (
              <label
                key={gateway.id}
                className="rounded-xl border border-(--color-border)/70 bg-(--color-card-2)/60 p-3.5 flex items-start justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-xs font-semibold text-(--color-text)">{gateway.name}</div>
                  <div className="text-[10px] text-(--color-text-secondary)">
                    {gateway.currencies.join(' / ')}
                  </div>
                  <span
                    className={[
                      'inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold',
                      gateway.configured
                        ? 'bg-(--color-success-soft) text-(--color-success)'
                        : 'bg-(--color-warning-soft) text-(--color-warning)',
                    ].join(' ')}
                  >
                    {gateway.configured ? 'Keys configured' : 'Missing secret'}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) =>
                    setGatewayEnabled((prev) => ({
                      ...prev,
                      [gateway.id]: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 mt-0.5 accent-(--color-primary)"
                />
              </label>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {!dirty && !saving && (
          <span className="text-[11px] text-(--color-text-tertiary)">No unsaved changes</span>
        )}
        {dirty && !bonusValid && (
          <span className="text-[11px] font-medium text-(--color-danger)">
            Signup bonus must be between 0 and 100,000.
          </span>
        )}
        <button
          type="submit"
          disabled={saving || !dirty || !bonusValid}
          className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          <span>{saving ? 'Saving…' : 'Save runtime settings'}</span>
        </button>
      </div>
    </form>
  );
};

export const AdminSettingsTab: React.FC<AdminSettingsTabProps> = ({
  settings,
  onSaveSettings,
}) => {
  const settingsVersionKey = settings
    ? `${settings.registration_enabled}-${settings.signup_bonus_chars}-${settings.gateways
        .map((g) => `${g.id}:${g.enabled}`)
        .join(',')}`
    : 'empty';

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="System"
        title="Runtime settings"
        description="Operational switches applied immediately across signup and checkout. Every change is written to the audit log."
      />

      <AdminPanel
        title="Operational switches & gateways"
        description="Control registration, the verified signup bonus, and which payment gateways are offered."
        icon={SlidersHorizontal}
      >
        {settings ? (
          <SettingsControlForm
            key={settingsVersionKey}
            settings={settings}
            onSaveSettings={onSaveSettings}
          />
        ) : (
          <div className="py-6 text-center text-xs text-(--color-text-secondary)">
            Loading runtime settings…
          </div>
        )}
      </AdminPanel>
    </div>
  );
};
