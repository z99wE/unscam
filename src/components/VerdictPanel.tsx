import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Info,
  RefreshCw,
  Share2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { AttackPath } from './AttackPath';
import {
  buildReport,
  confidenceLabel,
  engineLabel,
  verdictLabel,
  verdictShort,
} from '../lib/format';
import { buildShareUrl } from '../lib/share';
import type { ScamAnalysisResult } from '../types/scam';

interface VerdictPanelProps {
  status: 'idle' | 'loading' | 'ready';
  result: ScamAnalysisResult | null;
  notice: string | null;
  content: string;
  onReset: () => void;
}

type FeedbackKind = 'report' | 'reply' | 'share' | 'failed';

function VerdictIcon({ verdict }: { verdict: ScamAnalysisResult['verdict'] }) {
  if (verdict === 'scam') return <ShieldAlert size={30} aria-hidden="true" />;
  if (verdict === 'suspicious') return <AlertTriangle size={30} aria-hidden="true" />;
  return <ShieldCheck size={30} aria-hidden="true" />;
}

export function VerdictPanel({ status, result, notice, content, onReset }: VerdictPanelProps) {
  const [feedback, setFeedback] = useState<FeedbackKind | null>(null);

  const flash = (kind: FeedbackKind) => {
    setFeedback(kind);
    window.setTimeout(() => setFeedback(null), 2400);
  };

  const copyText = async (kind: 'report' | 'reply', text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      flash(kind);
    } catch {
      flash('failed');
    }
  };

  const share = async () => {
    if (!result) return;
    const url = buildShareUrl(result, window.location.origin, window.location.pathname);
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'unScam verdict',
          text: `${verdictLabel(result.verdict)} (${result.riskScore}/100) — ${result.scamType}`,
          url,
        });
        flash('share');
        return;
      }
      await navigator.clipboard.writeText(url);
      flash('share');
    } catch {
      // Sharing was cancelled or blocked; copying is the fallback.
      try {
        await navigator.clipboard.writeText(url);
        flash('share');
      } catch {
        flash('failed');
      }
    }
  };

  if (status === 'loading') {
    return (
      <section className="physical-card verdict-card" aria-busy="true" aria-label="Analysis result">
        <div className="skeleton" aria-hidden="true">
          <div className="skeleton-line skeleton-line-lg" />
          <div className="skeleton-line" />
          <div className="skeleton-line skeleton-line-sm" />
          <div className="skeleton-block" />
          <div className="skeleton-line" />
          <div className="skeleton-line skeleton-line-sm" />
        </div>
        <p className="sr-only" role="status">
          Checking the message for scam signals.
        </p>
      </section>
    );
  }

  if (status === 'idle' || !result) {
    return (
      <section className="physical-card verdict-card" aria-label="Analysis result">
        <h2 className="card-heading">Your verdict appears here</h2>
        <p className="card-sub">Every check gives you three things:</p>
        <ul className="empty-list">
          <li>
            <CheckCircle2 size={17} aria-hidden="true" />
            A risk score from 0 to 100, with the reasoning behind it.
          </li>
          <li>
            <CheckCircle2 size={17} aria-hidden="true" />
            Each red flag explained in plain language, with the exact evidence.
          </li>
          <li>
            <CheckCircle2 size={17} aria-hidden="true" />
            Concrete next steps and a safe reply you can send instead of engaging.
          </li>
        </ul>
        <div className="callout-neutral">
          <Info size={16} aria-hidden="true" />
          <span>
            unScam is a second opinion, not a guarantee. If money is already gone, contact your bank
            first — transfers are far easier to stop in the first hours.
          </span>
        </div>
      </section>
    );
  }

  return (
    <section
      id="verdict-panel"
      className="physical-card verdict-card"
      aria-label="Analysis result"
      tabIndex={-1}
    >
      <div className={`verdict-banner verdict-${result.verdict}`}>
        <div className="verdict-lead">
          <VerdictIcon verdict={result.verdict} />
          <div>
            <p className="verdict-label">{verdictLabel(result.verdict)}</p>
            <p className="verdict-type">{result.scamType}</p>
          </div>
        </div>
        <div className="verdict-score">
          <span className="verdict-score-value">{result.riskScore}</span>
          <span className="verdict-score-max">/100</span>
        </div>
      </div>

      <progress
        className={`score-progress score-progress-${result.verdict}`}
        value={result.riskScore}
        max={100}
        aria-label={`Risk score ${result.riskScore} out of 100`}
      >
        {result.riskScore}
      </progress>

      <p className="verdict-summary">{result.summary}</p>

      <div className="meta-row">
        <span className="meta-chip">{confidenceLabel(result.confidence)}</span>
        <span className="meta-chip">{engineLabel(result)}</span>
        {typeof result.modelScore === 'number' && (
          <span
            className="meta-chip meta-chip-model"
            aria-label={`Distilled on-device model scored this ${result.modelScore} out of 100`}
          >
            Distilled {result.modelScore}/100
          </span>
        )}
        <span className="meta-chip">{result.latencyMs} ms</span>
        <span className="meta-chip meta-chip-muted">v{result.engineVersion}</span>
      </div>

      {notice && (
        <div className="callout-warn">
          <Info size={16} aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}
      {result.aiNote && !notice && <p className="ai-note">{result.aiNote}</p>}

      {result.playbook && <AttackPath playbook={result.playbook} />}

      {result.signals.length > 0 && (
        <section className="result-section" aria-labelledby="signals-heading">
          <h3 id="signals-heading" className="result-heading">
            Why it looks risky <span className="heading-count">{result.signals.length}</span>
          </h3>
          <ul className="signal-list">
            {result.signals.map((signal) => (
              <li key={signal.id} className={`signal-item signal-${signal.severity}`}>
                <div className="signal-top">
                  <span className={`sev-badge sev-${signal.severity}`}>{signal.severity}</span>
                  <span className="signal-title">{signal.title}</span>
                  {signal.scoreImpact > 0 && (
                    <span className="signal-weight">+{signal.scoreImpact}</span>
                  )}
                </div>
                <p className="signal-explanation">{signal.explanation}</p>
                <code className="signal-evidence">{signal.evidence}</code>
                {signal.advice && <p className="signal-advice">{signal.advice}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {result.urls.length > 0 && (
        <section className="result-section" aria-labelledby="urls-heading">
          <h3 id="urls-heading" className="result-heading">
            Links inspected <span className="heading-count">{result.urls.length}</span>
          </h3>
          <ul className="url-list">
            {result.urls.map((url) => {
              const flags = [
                url.impersonatedBrand ? `imitates ${url.impersonatedBrand}` : null,
                url.hasCredentialMask ? 'hidden login' : null,
                url.isPunycode ? 'punycode' : null,
                url.isIpAddress ? 'raw IP' : null,
                url.isShortener ? 'shortened' : null,
                url.suspiciousTld ? `.${url.tld} TLD` : null,
                url.isInsecure ? 'no TLS' : null,
              ].filter((flag): flag is string => Boolean(flag));

              return (
                <li key={`${url.hostname}-${url.raw}`} className="url-item">
                  <span className="url-host">{url.hostname}</span>
                  {flags.length > 0 ? (
                    <span className="url-flags">{flags.join(' · ')}</span>
                  ) : (
                    <span className="url-flags url-flags-clean">no structural flags</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="result-section" aria-labelledby="steps-heading">
        <h3 id="steps-heading" className="result-heading">
          What to do next
        </h3>
        <ol className="steps-list">
          {result.actionableSteps.map((step, index) => (
            <li key={index}>{step}</li>
          ))}
        </ol>
      </section>

      {result.safeReplyDraft && (
        <div className="callout-gold">
          <div className="callout-gold-head">
            <span>Safe reply you can send</span>
            <button
              type="button"
              className="btn-inline"
              onClick={() => copyText('reply', result.safeReplyDraft ?? '')}
            >
              <ClipboardCopy size={14} aria-hidden="true" />
              {feedback === 'reply' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="callout-gold-body">“{result.safeReplyDraft}”</p>
        </div>
      )}

      <div className="result-actions">
        <button
          type="button"
          className="btn-secondary-dark"
          onClick={() => copyText('report', buildReport(result, content))}
        >
          <ClipboardCopy size={16} aria-hidden="true" />
          {feedback === 'report' ? 'Report copied' : 'Copy full report'}
        </button>
        <button type="button" className="btn-secondary" onClick={share}>
          <Share2 size={16} aria-hidden="true" />
          {feedback === 'share' ? 'Link ready' : 'Share verdict'}
        </button>
        <button type="button" className="btn-ghost" onClick={onReset}>
          <RefreshCw size={16} aria-hidden="true" />
          Check another
        </button>
      </div>

      <p className="verdict-footnote">
        Verdict: {verdictShort(result.verdict)} · {result.riskScore}/100 · analysed by{' '}
        {engineLabel(result)}
      </p>

      <p className="sr-only" role="status" aria-live="polite">
        {feedback === 'failed'
          ? 'Could not copy to the clipboard.'
          : feedback === 'share'
            ? 'Share link ready.'
            : feedback === 'report'
              ? 'Report copied.'
              : feedback === 'reply'
                ? 'Safe reply copied.'
                : ''}
      </p>
    </section>
  );
}
