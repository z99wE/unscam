import { useCallback, useEffect, useId, useRef, useState } from 'react';

import {
  ACCEPTED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  describeImage,
  formatBytes,
  inspectImage,
  validateImageFile,
  type ImageProvenance,
  type ProvenanceKind,
} from '../lib/provenance';

export interface ImageReport {
  report: ImageProvenance;
  previewUrl: string | null;
  fileName: string;
}

interface OriginCheckProps {
  onReport: (report: ImageReport) => void;
  /** True while the result column is showing a report. */
  hasReport: boolean;
}

const KIND_LABEL: Record<ProvenanceKind, string> = {
  'ai-generated': 'AI-generated origin',
  edited: 'Edited image',
  camera: 'Camera capture',
  screenshot: 'Screenshot',
  unknown: 'Origin unclear',
};

/**
 * Drop zone for the provenance check. The report itself renders in the result
 * column (see ProvenancePanel), so the scanner card keeps a predictable shape.
 */
export function OriginCheck({ onReport, hasReport }: OriginCheckProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<'idle' | 'reading'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [canPaste, setCanPaste] = useState(false);

  // Clipboard image reading is Chromium-first; the button is only offered when
  // the API exists, and the file picker is always available as a fallback.
  useEffect(() => {
    setCanPaste(typeof navigator !== 'undefined' && typeof navigator.clipboard?.read === 'function');
  }, []);

  const analyzeFile = useCallback(
    async (file: File) => {
      const problem = validateImageFile(file);
      if (problem) {
        setError(problem);
        setStatus('idle');
        return;
      }

      setError(null);
      setStatus('reading');

      try {
        const buffer = await file.arrayBuffer();
        const report = inspectImage(new Uint8Array(buffer), file.type);
        onReport({
          report,
          previewUrl: URL.createObjectURL(file),
          fileName: file.name,
        });
      } catch {
        setError('That file could not be read. Try a different image.');
      } finally {
        setStatus('idle');
      }
    },
    [onReport]
  );

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void analyzeFile(file);
  };

  const handlePaste = async () => {
    setError(null);

    if (!canPaste) {
      setError('This browser cannot read the clipboard directly. Drop the image or choose a file instead.');
      return;
    }

    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((candidate) => ACCEPTED_IMAGE_TYPES.includes(candidate));
        if (!type) continue;
        const blob = await item.getType(type);
        const extension = type.split('/')[1] ?? 'png';
        await analyzeFile(new File([blob], `clipboard.${extension}`, { type }));
        return;
      }
      setError('No image found on the clipboard. Copy a screenshot, then try again.');
    } catch {
      setError('Clipboard access was blocked. Drop the image or choose a file instead.');
    }
  };

  return (
    <div className="origin-check">
      <div
        className={`origin-drop${dragging ? ' origin-drop-active' : ''}${
          hasReport ? ' origin-drop-checked' : ''
        }`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          className="origin-file-input"
          accept={ACCEPTED_IMAGE_TYPES.join(',')}
          tabIndex={-1}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void analyzeFile(file);
          }}
        />

        <p className="origin-drop-kicker">Local provenance check</p>
        <p className="origin-drop-title">
          {hasReport ? 'Report ready — check another image' : 'Drop a screenshot or photo'}
        </p>
        <p className="origin-drop-copy">
          unScam reads the file’s own provenance — camera, editor, generator and C2PA tags — without
          uploading a single pixel.
        </p>

        <div className="origin-drop-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => inputRef.current?.click()}
            disabled={status === 'reading'}
          >
            {status === 'reading' ? 'Reading…' : hasReport ? 'Check another' : 'Choose image'}
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={handlePaste}
            disabled={status === 'reading' || !canPaste}
          >
            Paste screenshot
          </button>
        </div>

        <p className="origin-drop-limit">
          JPEG, PNG, WebP or GIF · up to {formatBytes(MAX_IMAGE_BYTES)} · checked in this tab
        </p>
      </div>

      {error && (
        <div className="callout-warn origin-error" role="alert">
          <p className="callout-label">Could not read image</p>
          <p>{error}</p>
        </div>
      )}
    </div>
  );
}

interface OriginReportProps {
  report: ImageProvenance;
  previewUrl: string | null;
  onReset: () => void;
}

/** Presentational report, exported so its markup can be tested in isolation. */
export function OriginReport({ report, previewUrl, onReset }: OriginReportProps) {
  const titleId = `${useId()}-origin-title`;

  return (
    <article className="origin-report" aria-labelledby={titleId}>
      <div className={`origin-banner origin-${report.kind}`}>
        <div className="origin-banner-copy">
          <p className="origin-kind">
            {KIND_LABEL[report.kind]} · {report.confidence} confidence
          </p>
          <h3 id={titleId} className="origin-headline">
            {report.headline}
          </h3>
        </div>
        {previewUrl && (
          <img
            className="origin-thumb"
            src={previewUrl}
            alt="Preview of the image you checked"
            width={56}
            height={56}
          />
        )}
      </div>

      <p className="origin-summary">{report.summary}</p>

      <dl className="origin-facts">
        <div>
          <dt>File</dt>
          <dd>{describeImage(report)}</dd>
        </div>
        {report.camera && (
          <div>
            <dt>Capture device</dt>
            <dd>{report.camera}</dd>
          </div>
        )}
        {report.generator && (
          <div>
            <dt>Generator</dt>
            <dd>{report.generator}</dd>
          </div>
        )}
        {report.software && (
          <div>
            <dt>Software</dt>
            <dd>{report.software}</dd>
          </div>
        )}
      </dl>

      <h4 className="origin-subheading">What the file says</h4>
      <ul className="origin-signals">
        {report.signals.map((signal) => (
          <li key={signal.id} className={`origin-signal origin-${signal.severity}`}>
            <div className="origin-signal-top">
              <span className={`sev-badge sev-${signal.severity}`}>{signal.severity}</span>
              <span className="origin-signal-title">{signal.title}</span>
            </div>
            <p className="origin-signal-copy">{signal.explanation}</p>
            <code className="origin-evidence">{signal.evidence}</code>
          </li>
        ))}
      </ul>

      <div className="origin-limits">
        <h4 className="origin-subheading">What this cannot tell you</h4>
        <ul>
          {report.limitations.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
        </ul>
      </div>

      <button type="button" className="btn-ghost" onClick={onReset}>
        Clear image report
      </button>
    </article>
  );
}
