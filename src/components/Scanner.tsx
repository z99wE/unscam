import { useRef } from 'react';

import { SAMPLE_CASES } from '../data/samples';
import { OriginCheck, type ImageReport } from './OriginCheck';
import type { ContentChannel, ScanMode } from '../types/scam';

const MODES: Array<{ id: ScanMode; label: string; note: string }> = [
  { id: 'text', label: 'Message text', note: 'Paste the content' },
  { id: 'image', label: 'Image or screenshot', note: 'Read file provenance' },
];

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
  mode: ScanMode;
  loading: boolean;
  onContentChange: (value: string) => void;
  onChannelChange: (channel: ContentChannel) => void;
  onModeChange: (mode: ScanMode) => void;
  onImageReport: (report: ImageReport) => void;
  hasImageReport: boolean;
  onSubmit: () => void;
  onClear: () => void;
}

export function Scanner({
  content,
  channel,
  mode,
  loading,
  onContentChange,
  onChannelChange,
  onModeChange,
  onImageReport,
  hasImageReport,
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

  const isText = mode === 'text';

  return (
    <form
      className="physical-card scanner-card"
      onSubmit={(event) => {
        event.preventDefault();
        if (isText) onSubmit();
      }}
      aria-labelledby="scanner-heading"
    >
      <h2 id="scanner-heading" className="card-heading">
        Inspect suspicious content
      </h2>
      <p className="card-sub">
        {isText
          ? 'Pick the channel you received it on, or leave Auto-detect on. Everything is analysed in memory.'
          : 'Check where an image came from — camera, editor, generator or content credential. The file never leaves your browser.'}
      </p>

      <fieldset className="mode-fieldset">
        <legend className="field-label">What are you checking?</legend>
        <div className="mode-tabs">
          {MODES.map((option) => (
            <label
              key={option.id}
              className={`mode-tab${mode === option.id ? ' mode-tab-active' : ''}`}
            >
              <input
                type="radio"
                name="scan-mode"
                value={option.id}
                className="channel-input"
                checked={mode === option.id}
                onChange={() => onModeChange(option.id)}
              />
              <span className="mode-tab-label">{option.label}</span>
              <span className="mode-tab-note">{option.note}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {!isText ? (
        <OriginCheck onReport={onImageReport} hasReport={hasImageReport} />
      ) : (
        <>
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
          <p className="scanner-trust">
            Frozen on-edge model. No account. No message stored.
          </p>

          <div className="scanner-actions">
            <button type="button" className="btn-ghost" onClick={onClear} disabled={loading || !content}>
              Clear
            </button>
            <button type="submit" className="btn-primary" disabled={loading || !content.trim()}>
              {loading ? 'Checking…' : 'Check risk'}
            </button>
          </div>
        </div>

        <p className="keyboard-hint">
          Press <kbd>⌘</kbd> + <kbd>Enter</kbd> to run a check.
        </p>
        </>
      )}
    </form>
  );
}
