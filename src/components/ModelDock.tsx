import { useState } from 'react';
import { PROVIDER_PRESETS, type LlmProviderConfig, type LlmProviderKind } from '../lib/llm';

interface ModelDockProps {
  config: LlmProviderConfig;
  enabled: boolean;
  busy: boolean;
  hasResult: boolean;
  status: string | null;
  onChange: (config: LlmProviderConfig) => void;
  onEnabledChange: (enabled: boolean) => void;
  onRun: () => void;
  onClear: () => void;
}

const KINDS: Array<{ id: LlmProviderKind; label: string }> = [
  { id: 'openai-compatible', label: 'Custom AI service' },
  { id: 'openrouter', label: 'AI gateway' },
  { id: 'local', label: 'On this device' },
];

export function ModelDock({
  config,
  enabled,
  busy,
  hasResult,
  status,
  onChange,
  onEnabledChange,
  onRun,
  onClear,
}: ModelDockProps) {
  const [showKey, setShowKey] = useState(false);

  const setKind = (kind: LlmProviderKind) => {
    const preset = PROVIDER_PRESETS[kind];
    onChange({ ...preset, apiKey: config.apiKey });
  };

  return (
    <section className="physical-card model-dock" aria-labelledby="model-dock-heading">
      <div className="model-dock-head">
        <div>
          <p className="model-dock-eyebrow">Optional second opinion</p>
          <h2 id="model-dock-heading" className="card-heading">Want another check?</h2>
        </div>
        <label className="dock-switch">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => onEnabledChange(e.target.checked)}
          />
          <span>{enabled ? 'Armed' : 'Off'}</span>
        </label>
      </div>

      <p className="card-sub">
        Optional. Use your own AI access for a second opinion. Your key stays in this tab only,
        is never saved, and is never sent to unScam.
      </p>

      <div className="dock-grid">
        <label className="field-group">
          <span className="field-label">Service</span>
          <select
            className="dock-input"
            value={config.kind}
            onChange={(e) => setKind(e.target.value as LlmProviderKind)}
          >
            {KINDS.map((k) => (
              <option key={k.id} value={k.id}>{k.label}</option>
            ))}
          </select>
        </label>

        <label className="field-group">
          <span className="field-label">AI name (optional)</span>
          <input
            className="dock-input"
            value={config.model}
            onChange={(e) => onChange({ ...config, model: e.target.value })}
            placeholder="Default"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
      </div>

      <label className="field-group">
        <span className="field-label">Service address</span>
        <input
          className="dock-input"
          value={config.baseUrl}
          onChange={(e) => onChange({ ...config, baseUrl: e.target.value })}
          placeholder={PROVIDER_PRESETS[config.kind].baseUrl}
          autoComplete="off"
          spellCheck={false}
          inputMode="url"
        />
      </label>

      <label className="field-group">
        <span className="field-label">Private key (this tab only)</span>
        <div className="dock-key-row">
          <input
            className="dock-input"
            type={showKey ? 'text' : 'password'}
            value={config.apiKey}
            onChange={(e) => onChange({ ...config, apiKey: e.target.value })}
            placeholder={config.kind === 'local' ? 'Not needed on this device' : 'Paste your private key for this tab only'}
            autoComplete="off"
            spellCheck={false}
          />
          <button type="button" className="btn-ghost dock-show" onClick={() => setShowKey((v) => !v)}>
            {showKey ? 'Hide' : 'Show'}
          </button>
        </div>
      </label>

      <div className="dock-actions">
        <button
          type="button"
          className="btn-primary"
          onClick={onRun}
          disabled={!enabled || busy || !hasResult}
        >
          {busy ? 'Running…' : 'Run second opinion'}
        </button>
        <button type="button" className="btn-ghost" onClick={onClear}>
          Clear key
        </button>
      </div>

      <p className="dock-note">
        The check goes directly from your browser to the service you chose. Sensitive details are hidden before sending.
        A risky result can never be downgraded by a second opinion. Your key is used only in this tab and never saved.
      </p>
      {status && <p className="dock-status" role="status">{status}</p>}
    </section>
  );
}
