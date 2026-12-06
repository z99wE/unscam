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
  { id: 'openai-compatible', label: 'OpenAI-compatible' },
  { id: 'openrouter', label: 'OpenRouter' },
  { id: 'local', label: 'Local LLM' },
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
          <p className="model-dock-eyebrow">BYOK model dock</p>
          <h2 id="model-dock-heading" className="card-heading">Second opinion, your model</h2>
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
        Optional. Run a second opinion with your own OpenAI-compatible key, OpenRouter, or a local
        model. The key lives in memory only for this tab and is never stored or sent to unScam.
      </p>

      <div className="dock-grid">
        <label className="field-group">
          <span className="field-label">Provider</span>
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
          <span className="field-label">Model</span>
          <input
            className="dock-input"
            value={config.model}
            onChange={(e) => onChange({ ...config, model: e.target.value })}
            placeholder={PROVIDER_PRESETS[config.kind].model}
            autoComplete="off"
            spellCheck={false}
          />
        </label>
      </div>

      <label className="field-group">
        <span className="field-label">Endpoint (OpenAI-compatible /v1)</span>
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
        <span className="field-label">API key (memory only)</span>
        <div className="dock-key-row">
          <input
            className="dock-input"
            type={showKey ? 'text' : 'password'}
            value={config.apiKey}
            onChange={(e) => onChange({ ...config, apiKey: e.target.value })}
            placeholder={config.kind === 'local' ? 'Not needed for local models' : 'Paste key for this session only'}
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
        Direct browser call to the endpoint you chose. Sensitive values are redacted before sending.
        The frozen edge verdict can never be downgraded by a model. For local Ollama, allow this
        origin with <code>OLLAMA_ORIGINS</code> (CORS).
      </p>
      {status && <p className="dock-status" role="status">{status}</p>}
    </section>
  );
}
