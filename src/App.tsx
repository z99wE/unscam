import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Shield,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { SAMPLE_CASES } from './data/samples';
import { runEdgeForensics } from './lib/forensics';
import type { ContentChannel, ScamAnalysisResult } from './types/scam';

const CHANNELS: Array<{ id: ContentChannel; label: string }> = [
  { id: 'auto', label: 'Auto-Detect' },
  { id: 'sms', label: 'SMS / Text' },
  { id: 'email', label: 'Email' },
  { id: 'url', label: 'Website / URL' },
  { id: 'offer', label: 'Offer / DM' },
];

export function App() {
  const [content, setContent] = useState('');
  const [channel, setChannel] = useState<ContentChannel>('auto');
  const [useAi, setUseAi] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScamAnalysisResult | null>(null);
  const [copiedReply, setCopiedReply] = useState(false);

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) {
      setError('Paste a suspicious message, email, offer, or URL first.');
      return;
    }

    setLoading(true);
    setError(null);
    setCopiedReply(false);

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: trimmed, channel, useAi }),
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || `Analysis failed (${res.status})`);
      }

      const data = (await res.json()) as ScamAnalysisResult;
      setResult(data);
    } catch {
      // Graceful local edge-forensics fallback when running Vite dev without Wrangler
      const fallback = runEdgeForensics(trimmed, channel);
      setResult(fallback);
    } finally {
      setLoading(false);
    }
  }

  function handleCopyReply() {
    if (!result?.safeReplyDraft) return;
    navigator.clipboard.writeText(result.safeReplyDraft).then(() => {
      setCopiedReply(true);
      setTimeout(() => setCopiedReply(false), 2000);
    });
  }

  return (
    <>
      <a href="#scanner" className="skip-link">
        Skip to Scam Scanner
      </a>

      <header className="top-nav">
        <div className="nav-inner">
          <a href="#top" className="brand" aria-label="unScam Home">
            <span className="brand-badge" aria-hidden="true">
              <Shield size={18} strokeWidth={2.5} />
            </span>
            <span>unScam</span>
          </a>

          <a href="#how-it-works" style={{ color: 'rgba(255,255,255,0.85)', textDecoration: 'none', fontSize: 14, fontWeight: 500 }}>
            How It Works
          </a>
        </div>
      </header>

      <main id="top">
        <section className="hero-canvas" aria-labelledby="hero-title">
          <div className="hero-inner">
            <div>
              <h1 id="hero-title" className="hero-title">
                Stop digital scams before you click.
              </h1>
              <p className="hero-subtitle">
                Paste any suspicious text, email, offer, or link. unScam checks
                for hidden traps, explains why it looks risky, and gives you
                clear next steps.
              </p>
              <div className="hero-actions">
                <a href="#scanner" className="btn-primary">
                  <Sparkles size={18} aria-hidden="true" />
                  Scan a Message
                </a>
                <a href="#how-it-works" className="btn-secondary">
                  How It Works
                </a>
              </div>
            </div>

            <aside className="hero-telemetry" aria-label="Protection Architecture">
              <div className="telemetry-grid">
                <div className="telemetry-stat">
                  <div className="telemetry-value">&lt; 5 ms</div>
                  <div className="telemetry-label">Edge URL &amp; Homograph Check</div>
                </div>
                <div className="telemetry-stat">
                  <div className="telemetry-value">Zero</div>
                  <div className="telemetry-label">Data Stored on Servers</div>
                </div>
                <div className="telemetry-stat">
                  <div className="telemetry-value">16+</div>
                  <div className="telemetry-label">Brand Impersonation Guards</div>
                </div>
                <div className="telemetry-stat">
                  <div className="telemetry-value">Free Tier</div>
                  <div className="telemetry-label">Cloudflare Pages + Workers</div>
                </div>
              </div>
            </aside>
          </div>
        </section>

        <section id="scanner" className="workspace-section" aria-label="Scam Scanner Workspace">
          <div className="workspace-container">
            <form className="physical-card" onSubmit={handleAnalyze}>
              <h2 className="card-heading">Inspect Suspicious Content</h2>
              <p className="card-sub">
                Choose a channel or leave on Auto-Detect. Sensitive card/SSN patterns
                are redacted before AI analysis.
              </p>

              <div className="channel-tabs" role="group" aria-label="Content channel">
                {CHANNELS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="channel-tab"
                    aria-pressed={channel === c.id}
                    onClick={() => setChannel(c.id)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <label htmlFor="scam-input" className="skip-link">
                Suspicious message, email, offer, or URL
              </label>
              <textarea
                id="scam-input"
                className="scanner-textarea"
                placeholder="Paste a suspicious SMS, email, crypto offer, or URL here..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                maxLength={10000}
              />

              <div className="samples-row" aria-label="Try a sample">
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--bt-ink-muted)' }}>
                  Try sample:
                </span>
                {SAMPLE_CASES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    className="sample-chip"
                    onClick={() => {
                      setContent(sample.content);
                      setChannel(sample.channel);
                      setError(null);
                    }}
                  >
                    {sample.label}
                  </button>
                ))}
              </div>

              {error && (
                <p role="alert" style={{ color: 'var(--risk-scam)', fontSize: 14, fontWeight: 600 }}>
                  {error}
                </p>
              )}

              <div className="scanner-footer">
                <label className="ai-toggle">
                  <input
                    type="checkbox"
                    checked={useAi}
                    onChange={(e) => setUseAi(e.target.checked)}
                  />
                  <span>Use Adaption AI deep explanation</span>
                </label>

                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? 'Analyzing…' : 'Analyze Risk'}
                </button>
              </div>
            </form>

            <section
              className="physical-card"
              aria-live="polite"
              aria-label="Analysis Result"
            >
              {!result ? (
                <div>
                  <h2 className="card-heading">Forensic Verdict</h2>
                  <p className="card-sub">
                    Submit a message or click a sample on the left to see a full
                    risk breakdown, highlighted red flags, and safe next steps.
                  </p>
                  <div className="gold-callout">
                    Tip: unScam runs deterministic URL, homograph, and social-engineering
                    checks at the edge for free before spending any AI credits.
                  </div>
                </div>
              ) : (
                <div>
                  <div
                    className={`verdict-banner verdict-${result.verdict}`}
                    role="status"
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      {result.verdict === 'safe' ? (
                        <CheckCircle2 size={28} aria-hidden="true" />
                      ) : result.verdict === 'suspicious' ? (
                        <AlertTriangle size={28} aria-hidden="true" />
                      ) : (
                        <ShieldAlert size={28} aria-hidden="true" />
                      )}
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase' }}>
                          {result.verdict} • {result.scamType}
                        </div>
                        <div style={{ fontSize: 14, marginTop: 2 }}>{result.summary}</div>
                      </div>
                    </div>
                    <div className="score-pill">{result.riskScore}/100</div>
                  </div>

                  {result.signals.length > 0 && (
                    <>
                      <h3 style={{ fontSize: 15, color: 'var(--bt-navy)', margin: '0 0 10px' }}>
                        Why It Appears Risky ({result.signals.length})
                      </h3>
                      <ul className="signal-list">
                        {result.signals.map((sig) => (
                          <li key={sig.id} className="signal-item">
                            <div className="signal-title">{sig.title}</div>
                            <div style={{ fontSize: 13, color: 'var(--bt-ink-muted)', marginBottom: 6 }}>
                              {sig.explanation}
                            </div>
                            <code className="signal-evidence">{sig.evidence}</code>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}

                  <h3 style={{ fontSize: 15, color: 'var(--bt-navy)', margin: '0 0 10px' }}>
                    Recommended Next Steps
                  </h3>
                  <ol className="steps-list">
                    {result.actionableSteps.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ol>

                  {result.safeReplyDraft && (
                    <div className="gold-callout">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <span>Safe Reply / Refusal Script</span>
                        <button
                          type="button"
                          onClick={handleCopyReply}
                          className="sample-chip"
                          style={{ background: 'var(--bt-white)' }}
                        >
                          <Copy size={12} aria-hidden="true" />{' '}
                          {copiedReply ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <p style={{ margin: '8px 0 0', fontWeight: 500 }}>
                        “{result.safeReplyDraft}”
                      </p>
                    </div>
                  )}

                  <p style={{ fontSize: 12, color: 'var(--bt-ink-muted)', marginTop: 14, marginBottom: 0 }}>
                    Engine: {result.engine}
                    {result.modelUsed ? ` (${result.modelUsed})` : ''} • {result.latencyMs} ms
                  </p>
                </div>
              )}
            </section>
          </div>
        </section>

        <section
          id="how-it-works"
          style={{ maxWidth: 1160, margin: '0 auto 64px', padding: '0 24px' }}
          aria-labelledby="how-title"
        >
          <div className="physical-card">
            <h2 id="how-title" className="card-heading">
              Two-Layer Edge + AI Defense
            </h2>
            <p className="card-sub">
              Built for speed, privacy, and minimal credit usage on Cloudflare’s free tier.
            </p>
            <div className="telemetry-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
              <div>
                <h3 style={{ fontSize: 16, color: 'var(--bt-navy)', margin: '0 0 6px' }}>
                  1. Zero-Cost Edge Forensics
                </h3>
                <p style={{ fontSize: 14, color: 'var(--bt-ink-muted)', margin: 0 }}>
                  Detects Punycode homographs, brand lookalike domains, credential-masking
                  URLs, urgency triggers, and seed-phrase traps in under 5 ms.
                </p>
              </div>
              <div>
                <h3 style={{ fontSize: 16, color: 'var(--bt-navy)', margin: '0 0 6px' }}>
                  2. Low-Cost Adaption AI
                </h3>
                <p style={{ fontSize: 14, color: 'var(--bt-ink-muted)', margin: 0 }}>
                  Sends only compact forensic signals + redacted text to Adaption Labs’
                  fast models for plain-English explanations and safe action plans.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        unScam — AI Scam Shield • Deployed on Cloudflare Pages &amp; Workers
      </footer>
    </>
  );
}

export default App;
