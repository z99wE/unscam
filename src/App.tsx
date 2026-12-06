import { useState } from 'react';
import { SpectralTiles } from './components/SpectralTiles';
import { TerminalNoise } from './components/TerminalNoise';
import { SAMPLE_CASES } from './data/samples';
import { runEdgeForensics } from './lib/forensics';
import type { ContentChannel, ScamAnalysisResult } from './types/scam';

type PageId = 'scanner' | 'vault' | 'story' | 'playbook' | 'lab';

const PAGES: Array<{ id: PageId; label: string }> = [
  { id: 'scanner', label: 'Scanner' },
  { id: 'vault', label: 'Threat Vault' },
  { id: 'story', label: 'How We Built It' },
  { id: 'playbook', label: 'Playbook' },
  { id: 'lab', label: 'Edge Lab' },
];

const CHANNELS: Array<{ id: ContentChannel; label: string }> = [
  { id: 'auto', label: 'Auto-Detect' },
  { id: 'sms', label: 'SMS / Text' },
  { id: 'email', label: 'Email' },
  { id: 'url', label: 'Website / URL' },
  { id: 'offer', label: 'Offer / DM' },
];

const CAROUSEL_ITEMS = [
  { title: 'Hardware Monolith', image: '/assets/security-monolith.jpg' },
  { title: 'Phishing Hook Forensics', image: '/assets/chrome-hook.jpg' },
  { title: 'Vault Lock Guard', image: '/assets/chrome-padlock.jpg' },
  { title: 'Biometric Radar Lens', image: '/assets/biometric-lens.jpg' },
  { title: 'Encrypted Data Cube', image: '/assets/encrypted-cube.jpg' },
  { title: 'Liquid-Chrome Shield', image: '/assets/hero-shield.jpg' },
  { title: 'Neural Node Sphere', image: '/assets/neural-node.jpg' },
  { title: 'Firewall Barrier Gate', image: '/assets/firewall-gate.jpg' },
  { title: 'Edge Processor Blade', image: '/assets/edge-blade.jpg' },
  { title: 'Cryptographic Token', image: '/assets/hardware-token.jpg' },
];

export function App() {
  const [activePage, setActivePage] = useState<PageId>('scanner');
  const [content, setContent] = useState('');
  const [channel, setChannel] = useState<ContentChannel>('auto');
  const [useAi, setUseAi] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScamAnalysisResult | null>(null);
  const [copiedReply, setCopiedReply] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  function handleHeroMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 18;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * -18;
    setTilt({ x, y });
  }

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

  function loadSampleIntoScanner(sampleContent: string, sampleChannel: ContentChannel) {
    setContent(sampleContent);
    setChannel(sampleChannel);
    setError(null);
    setActivePage('scanner');
  }

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to Main Content
      </a>

      <header className="top-nav">
        <div className="nav-inner">
          <button
            type="button"
            className="brand"
            onClick={() => setActivePage('scanner')}
          >
            unScam
          </button>

          <nav className="nav-tabs" aria-label="Primary Navigation">
            {PAGES.map((p) => (
              <button
                key={p.id}
                type="button"
                className="nav-tab"
                aria-current={activePage === p.id ? 'page' : undefined}
                onClick={() => setActivePage(p.id)}
              >
                {p.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main id="main-content">
        {activePage === 'scanner' && (
          <>
            <section className="band-canvas" aria-labelledby="hero-title">
              <div className="hero-inner">
                <div>
                  <span className="overline">EDGE SCAM SHIELD</span>
                  <h1 id="hero-title" className="display-xl">
                    Stop digital scams before you click.
                  </h1>
                  <p className="hero-subtitle">
                    Paste any suspicious text, email, offer, or link. unScam
                    checks for hidden traps, explains why it looks risky, and
                    gives you clear next steps.
                  </p>
                  <div className="hero-actions">
                    <a href="#scanner-box" className="btn-primary">
                      Scan a Message
                    </a>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setActivePage('story')}
                    >
                      How We Built It
                    </button>
                  </div>
                </div>

                <div
                  className="hero-3d-stage"
                  onMouseMove={handleHeroMouseMove}
                  onMouseLeave={() => setTilt({ x: 0, y: 0 })}
                >
                  <div
                    className="hero-3d-card"
                    style={{
                      transform: `rotateY(${tilt.x}deg) rotateX(${tilt.y}deg)`,
                    }}
                  >
                    <img
                      src="/assets/security-monolith.jpg"
                      alt="3D obsidian and brushed-titanium security monolith"
                    />
                  </div>
                </div>
              </div>
            </section>

            <TerminalNoise />

            <div className="carousel-strip" aria-label="Security Artifacts">
              <div className="carousel-track">
                {[...CAROUSEL_ITEMS, ...CAROUSEL_ITEMS].map((item, idx) => (
                  <div key={idx} className="carousel-slide">
                    <img src={item.image} alt={item.title} />
                    <div className="carousel-caption">{item.title}</div>
                  </div>
                ))}
              </div>
            </div>

            <section id="scanner-box" className="band-elevated" aria-label="Scam Scanner">
              <div className="container">
                <div className="workspace-grid">
                  <form className="card-surface" onSubmit={handleAnalyze}>
                    <span className="overline">INPUT</span>
                    <h2 className="card-heading">Inspect Suspicious Content</h2>
                    <p className="card-sub">
                      Choose a channel or leave on Auto-Detect. Card and SSN
                      numbers are redacted automatically.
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
                      <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--gq-ink-muted)' }}>
                        Try sample:
                      </span>
                      {SAMPLE_CASES.map((sample) => (
                        <button
                          key={sample.id}
                          type="button"
                          className="sample-chip"
                          onClick={() => loadSampleIntoScanner(sample.content, sample.channel)}
                        >
                          {sample.label}
                        </button>
                      ))}
                    </div>

                    {error && (
                      <p role="alert" style={{ color: 'var(--risk-scam)', fontSize: 14, fontWeight: 500 }}>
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
                        <span>Include deep behavioral explanation</span>
                      </label>

                      <button type="submit" className="btn-primary" disabled={loading}>
                        {loading ? 'Analyzing…' : 'Analyze Risk'}
                      </button>
                    </div>
                  </form>

                  <section className="card-surface" aria-live="polite" aria-label="Analysis Result">
                    {!result ? (
                      <div>
                        <span className="overline">VERDICT</span>
                        <h2 className="card-heading">Forensic Verdict</h2>
                        <p className="card-sub">
                          Submit a message or click a sample on the left to see
                          a full risk breakdown, highlighted red flags, and safe
                          next steps.
                        </p>
                        <div className="card-dark">
                          <strong>Zero-Cost Edge Protection:</strong> URL,
                          homograph, and social-engineering checks run instantly
                          at the edge.
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className={`verdict-banner verdict-${result.verdict}`} role="status">
                          <div>
                            <div style={{ fontSize: 12, fontWeight: 500, textTransform: 'uppercase' }}>
                              {result.verdict} • {result.scamType}
                            </div>
                            <div style={{ fontSize: 14, marginTop: 4 }}>{result.summary}</div>
                          </div>
                          <div className="score-pill">{result.riskScore}/100</div>
                        </div>

                        {result.signals.length > 0 && (
                          <>
                            <h3 style={{ fontSize: 15, margin: '0 0 10px' }}>
                              Why It Appears Risky ({result.signals.length})
                            </h3>
                            <ul className="signal-list">
                              {result.signals.map((sig) => (
                                <li key={sig.id} className="signal-item">
                                  <div className="signal-title">{sig.title}</div>
                                  <div style={{ fontSize: 13, color: 'var(--gq-ink-muted)', marginBottom: 6 }}>
                                    {sig.explanation}
                                  </div>
                                  <code className="signal-evidence">{sig.evidence}</code>
                                </li>
                              ))}
                            </ul>
                          </>
                        )}

                        <h3 style={{ fontSize: 15, margin: '0 0 10px' }}>
                          Recommended Next Steps
                        </h3>
                        <ol className="steps-list">
                          {result.actionableSteps.map((step, idx) => (
                            <li key={idx}>{step}</li>
                          ))}
                        </ol>

                        {result.safeReplyDraft && (
                          <div className="card-dark" style={{ marginTop: 18 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                              <strong>Safe Reply / Refusal Script</strong>
                              <button
                                type="button"
                                onClick={handleCopyReply}
                                className="sample-chip"
                              >
                                {copiedReply ? 'Copied' : 'Copy'}
                              </button>
                            </div>
                            <p style={{ margin: '8px 0 0', fontSize: 14 }}>
                              “{result.safeReplyDraft}”
                            </p>
                          </div>
                        )}

                        <p style={{ fontSize: 12, color: 'var(--gq-ink-muted)', marginTop: 14, marginBottom: 0 }}>
                          Engine: {result.engine} • {result.latencyMs} ms
                        </p>
                      </div>
                    )}
                  </section>
                </div>
              </div>
            </section>

            <section className="band-orange" aria-label="Call to Action">
              <div className="container" style={{ textAlign: 'center' }}>
                <h2 className="display-xl" style={{ color: '#ffffff', marginBottom: 12 }}>
                  Fast, private, zero-bloat protection.
                </h2>
                <p style={{ fontSize: 16, margin: '0 auto 24px', maxWidth: '48ch' }}>
                  Built on Cloudflare Pages &amp; Workers so anyone can verify suspicious messages in milliseconds.
                </p>
                <a
                  href="#scanner-box"
                  className="btn-secondary"
                  style={{ background: '#000000', color: '#ffffff', borderColor: '#000000' }}
                >
                  Scan Now
                </a>
              </div>
            </section>
          </>
        )}

        {activePage === 'vault' && (
          <section className="band-canvas" aria-labelledby="vault-title">
            <div className="container">
              <span className="overline">THREAT VAULT</span>
              <h1 id="vault-title" className="display-xl">
                Real-World Scam Patterns
              </h1>
              <p className="card-sub" style={{ marginBottom: 28 }}>
                Click any card to test it live in the Scanner.
              </p>
              <div className="grid-cards">
                {SAMPLE_CASES.map((s) => (
                  <article key={s.id} className="card-surface">
                    <h2 className="card-heading" style={{ fontSize: 20 }}>{s.label}</h2>
                    <p style={{ fontSize: 14, color: 'var(--gq-ink-muted)' }}>{s.content}</p>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => loadSampleIntoScanner(s.content, s.channel)}
                    >
                      Test in Scanner
                    </button>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {activePage === 'story' && (
          <section className="band-canvas" aria-labelledby="story-title">
            <div className="container">
              <span className="overline">OUR STORY</span>
              <h1 id="story-title" className="display-xl">
                How We Built unScam
              </h1>
              <p className="card-sub" style={{ marginBottom: 28 }}>
                A fast, privacy-first journey from idea to global edge protection.
              </p>
              <div className="grid-cards">
                <article className="card-surface">
                  <h2 className="card-heading" style={{ fontSize: 20 }}>01. The Problem</h2>
                  <p style={{ fontSize: 14, color: 'var(--gq-ink-muted)' }}>
                    Scammers use urgency, fake bank domains, and hidden characters to trick people in seconds.
                  </p>
                </article>
                <article className="card-dark">
                  <h2 className="card-heading" style={{ fontSize: 20 }}>02. Instant Edge Checks</h2>
                  <p style={{ fontSize: 14 }}>
                    We built a zero-cost forensic engine that spots fake domains and traps in under 5 ms.
                  </p>
                </article>
                <article className="card-surface">
                  <h2 className="card-heading" style={{ fontSize: 20 }}>03. Clear Guidance</h2>
                  <p style={{ fontSize: 14, color: 'var(--gq-ink-muted)' }}>
                    Sensitive numbers are redacted first, then plain-English guidance explains the risk and gives a safe reply.
                  </p>
                </article>
              </div>
            </div>
          </section>
        )}

        {activePage === 'playbook' && (
          <section className="band-canvas" aria-labelledby="playbook-title">
            <div className="container">
              <span className="overline">PLAYBOOK</span>
              <h1 id="playbook-title" className="display-xl">
                Shield Playbook
              </h1>
              <p className="card-sub" style={{ marginBottom: 28 }}>
                What to do if you already clicked a suspicious link or shared information.
              </p>
              <div className="card-surface">
                <ol className="steps-list" style={{ fontSize: 16 }}>
                  <li>Disconnect or close the suspicious tab immediately—do not enter any 2FA codes.</li>
                  <li>Change your password on the official site and enable app-based 2FA.</li>
                  <li>If you paid by card or bank, call the number on the back of your card to freeze it.</li>
                  <li>Report phishing texts by forwarding them to 7726 (SPAM) or reportfraud.ftc.gov.</li>
                </ol>
              </div>
            </div>
          </section>
        )}

        {activePage === 'lab' && (
          <section className="band-canvas" aria-labelledby="lab-title">
            <div className="container">
              <span className="overline">EDGE LAB</span>
              <h1 id="lab-title" className="display-xl">
                Two-Layer Defense
              </h1>
              <p className="card-sub" style={{ marginBottom: 28 }}>
                Running on Cloudflare Pages &amp; Workers free tier.
              </p>
              <div className="grid-cards">
                <article className="card-surface">
                  <h2 className="card-heading" style={{ fontSize: 20 }}>Layer 1: Edge Forensics</h2>
                  <p style={{ fontSize: 14, color: 'var(--gq-ink-muted)' }}>
                    16+ brand impersonation guards, Punycode (xn--) detection, @ credential-masking, and zero-width character checks.
                  </p>
                </article>
                <article className="card-dark">
                  <h2 className="card-heading" style={{ fontSize: 20 }}>Layer 2: Behavioral Analysis</h2>
                  <p style={{ fontSize: 14 }}>
                    Optional deep behavioral reasoning with automatic PII redaction and graceful offline fallback.
                  </p>
                </article>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="footer">
        <div className="footer-bg" aria-hidden="true" />
        <SpectralTiles />
        <div className="footer-content">
          <div style={{ fontSize: 22, fontWeight: 500, letterSpacing: '-0.02em' }}>
            unScam
          </div>
          <nav className="footer-links" aria-label="Footer Navigation">
            {PAGES.map((p) => (
              <button
                key={p.id}
                type="button"
                className="footer-link"
                onClick={() => setActivePage(p.id)}
              >
                {p.label}
              </button>
            ))}
          </nav>
          <p style={{ margin: 0, color: 'var(--gq-ink-muted)', fontSize: 13 }}>
            Instant Edge Scam Shield • Zero Server Storage
          </p>
        </div>
      </footer>
    </>
  );
}

export default App;
