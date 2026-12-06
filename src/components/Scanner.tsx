import { useRef } from 'react';
import { CornerDownLeft, Eraser, ScanSearch } from 'lucide-react';
import { SAMPLE_CASES } from '../data/samples';
import type { ContentChannel } from '../types/scam';

const CHANNELS: Array<{ id: ContentChannel; label: string }> = [
  { id: 'auto', label: 'Auto-detect' },
  { id: 'sms', label: 'SMS' },
  { id: 'email', label: 'Email' },
  { id: 'url', label: 'Website / URL' },
  { id: 'offer', label: 'Offer / DM' },
];

interface ScannerProps {
  content: string;
  channel: ContentChannel;
  useAi: boolean;
  aiAvailable: boolean;
  aiReason: string;
  loading: boolean;
  onContentChange: (value: string) => void;
  onChannelChange: (channel: ContentChannel) => void;
  onUseAiChange: (value: boolean) => void;
  onSubmit: () => void;
  onClear: () => void;
}

export function Scanner({
  content,
  channel,
  useAi,
  aiAvailable,
  aiReason,
  loading,
  onContentChange,
  onChannelChange,
  onUseAiChange,
  onSubmit,
  onClear,
}: ScannerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      onSubmit();
    }
  };

  const loadSample = (sampleContent: string) => {
    onContentChange(sampleContent);
    textareaRef.current?.focus();
  };

  return (
    <form
      className="physical-card scanner-card"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      aria-labelledby="scanner-heading"
    >
      <h2 id="scanner-heading" className="card-heading">
        Inspect suspicious content
      </h2>
      <p className="card-sub">
        Pick the channel you received it on, or leave Auto-detect on. Everything is analysed in
        memory.
      </p>

      <fieldset className="channel-fieldset">
        <legend className="field-label">Where did this arrive?</legend>
        <div className="channel-tabs">
          {CHANNELS.map((option) => (
            <label
              key={option.id}
              className={`channel-tab${channel === option.id ? ' channel-tab-active' : ''}`}
            >
              <input
                type="radio"
                name="channel"
                value={option.id}
                className="channel-input"
                checked={channel === option.id}
                onChange={() => onChannelChange(option.id)}
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>

      <label htmlFor="scam-input" className="field-label">
        Message, email, offer or link
      </label>
      <textarea
        id="scam-input"
        ref={textareaRef}
        className="scanner-textarea"
        placeholder="Paste it here, exactly as you received it…"
        value={content}
        onChange={(event) => onContentChange(event.target.value)}
        onKeyDown={handleKeyDown}
        maxLength={10_000}
        aria-describedby="scam-input-hint"
        spellCheck={false}
        autoComplete="off"
      />
      <div className="input-meta" id="scam-input-hint">
        <span>
          Nothing is stored. Card, ID, email and phone numbers are redacted before any AI call.
        </span>
        <span className="char-count">{content.length.toLocaleString()} / 10,000</span>
      </div>

      <div className="samples-row">
        <span className="samples-label" id="samples-help">
          Try a real-world example
        </span>
        {SAMPLE_CASES.map((sample) => (
          <button
            key={sample.id}
            type="button"
            className="sample-chip"
            onClick={() => loadSample(sample.content)}
            aria-label={`Load example: ${sample.label}`}
            aria-describedby="samples-help"
          >
            {sample.label}
          </button>
        ))}
      </div>

      <div className="scanner-footer">
        <div className="ai-toggle">
          <input
            id="ai-toggle"
            type="checkbox"
            checked={useAi && aiAvailable}
            disabled={!aiAvailable}
            onChange={(event) => onUseAiChange(event.target.checked)}
            aria-describedby="ai-reason"
          />
          <div>
            <label htmlFor="ai-toggle" className="ai-toggle-label">
              Add AI explanation
            </label>
            <p id="ai-reason" className="ai-toggle-note">
              {aiReason}
            </p>
          </div>
        </div>

        <div className="scanner-actions">
          <button type="button" className="btn-ghost" onClick={onClear} disabled={loading || !content}>
            <Eraser size={16} aria-hidden="true" />
            Clear
          </button>
          <button type="submit" className="btn-primary" disabled={loading || !content.trim()}>
            <ScanSearch size={18} aria-hidden="true" />
            {loading ? 'Checking…' : 'Check risk'}
          </button>
        </div>
      </div>

      <p className="keyboard-hint">
        <CornerDownLeft size={13} aria-hidden="true" />
        Press <kbd>⌘</kbd> + <kbd>Enter</kbd> to run a check.
      </p>
    </form>
  );
}
