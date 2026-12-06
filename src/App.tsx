import { useState } from 'react';
import { CyberSnake } from './components/CyberSnake';
import { EdgeTriage } from './components/EdgeTriage';
import FaultyTerminal from './components/FaultyTerminal';
import { SpectralTiles } from './components/SpectralTiles';
import { StoryStoryboard } from './components/StoryStoryboard';
import { TerminalNoise } from './components/TerminalNoise';
import { SAMPLE_CASES } from './data/samples';
import { runEdgeForensics } from './lib/forensics';
import type { ContentChannel, ScamAnalysisResult } from './types/scam';

type PageId = 'scanner' | 'play' | 'vault' | 'story' | 'playbook' | 'lab' | 'about';

const PAGES: Array<{ id: PageId; label: string }> = [
  { id: 'scanner', label: 'Scanner' },
  { id: 'play', label: 'Play' },
  { id: 'vault', label: 'Threat Vault' },
  { id: 'story', label: 'How We Built It' },
  { id: 'playbook', label: 'Playbook' },
  { id: 'lab', label: 'Edge Lab' },
  { id: 'about', label: 'About' },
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
            <section className="band-canvas" aria-labelledby="hero-title" style={{ position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', inset: 0, opacity: 0.42, pointerEvents: 'none' }}>
                <FaultyTerminal
                  tint="#F97316"
                  glyphs="blocks"
                  scale={2.1}
                  digitSize={2.7}
                  timeScale={2.5}
                  brightness={0.8}
                  glow={0.5}
                  persistence={0.5}
                  mouseStrength={0.3}
                  mouseGlow={0.6}
                  curvature={0.07}
                  vignette={0.25}
                  clickEffect="glitch"
                  scanlineIntensity={0.2}
                  noiseAmp={0.9}
                />
              </div>
              <div className="hero-inner" style={{ position: 'relative' }}>
                <div>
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

                <div className="hero-3d-stage">
                  <iframe
                    src="/assets/neural-orb.html"
                    title="Interactive 3D Liquid Chrome Neural Orb"
                    style={{
                      width: 360,
                      height: 360,
                      border: 'none',
                      background: 'transparent',
                    }}
                  />
                </div>
              </div>
            </section>

            <TerminalNoise />

            <div className="carousel-strip" aria-label="Security Artifacts">
              <div className="carousel-track">
                {[...CAROUSEL_ITEMS, ...CAROUSEL_ITEMS].map((item, idx) => (
                  <div key={idx} className="carousel-slide">
                    <img src={item.image} alt={item.title} loading="lazy" decoding="async" />
                  </div>
                ))}
              </div>
            </div>

            <section id="scanner-box" className="band-elevated" aria-label="Scam Scanner">
              <div className="container">
                <div className="workspace-grid">
                  <form className="card-surface" onSubmit={handleAnalyze}>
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

                    <label htmlFor="scam-input" className="field-label" style={{ marginTop: 8, display: 'block' }}>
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
                          Checked in {result.latencyMs} ms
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
                  Check suspicious messages in milliseconds and get clear, safe next steps.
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

        {activePage === 'play' && (
          <section className="band-canvas" aria-labelledby="play-title">
            <div className="container">
              <h1 id="play-title" className="display-xl">
                Cyber Snake
              </h1>
              <CyberSnake />
            </div>
          </section>
        )}

        {activePage === 'vault' && (
          <section className="band-canvas" aria-labelledby="vault-title">
            <div className="container">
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
              <h1 id="story-title" className="display-xl">
                How We Built unScam
              </h1>
              <p className="card-sub" style={{ marginBottom: 28 }}>
                A fast, privacy-first journey from idea to global edge protection.
              </p>
              <StoryStoryboard />
            </div>
          </section>
        )}

        {activePage === 'playbook' && (
          <section className="band-canvas" aria-labelledby="playbook-title">
            <div className="container">
              <h1 id="playbook-title" className="display-xl">
                Shield Playbook
              </h1>
              <p className="card-sub" style={{ marginBottom: 28 }}>
                Exhaustive step-by-step response if you clicked a suspicious link, shared credentials, or sent money.
              </p>
              <div className="grid-cards">
                <article className="card-surface">
                  <span className="overline">01 / CONTAINMENT</span>
                  <h2 className="card-heading" style={{ fontSize: 20 }}>Stop the Bleed</h2>
                  <ol className="steps-list">
                    <li>Close the suspicious tab immediately and do not enter any 2FA or OTP codes.</li>
                    <li>If you downloaded a file, disconnect from Wi-Fi/cellular before opening anything.</li>
                    <li>Screenshot the message, URL, and sender details for bank or police reports.</li>
                  </ol>
                </article>

                <article className="card-surface">
                  <span className="overline">02 / ACCOUNTS</span>
                  <h2 className="card-heading" style={{ fontSize: 20 }}>Lock Down Logins</h2>
                  <ol className="steps-list">
                    <li>Change the compromised password—and any other account reusing that password.</li>
                    <li>Sign out of all active sessions and revoke unknown connected apps.</li>
                    <li>Switch from SMS 2FA to an authenticator app or hardware security key.</li>
                  </ol>
                </article>

                <article className="card-surface">
                  <span className="overline">03 / FINANCIAL</span>
                  <h2 className="card-heading" style={{ fontSize: 20 }}>Protect Money &amp; Credit</h2>
                  <ol className="steps-list">
                    <li>Call the number on the back of your card immediately to freeze or replace it.</li>
                    <li>Report unauthorized wire, Zelle, or crypto transfers to your bank’s fraud desk.</li>
                    <li>Place a free credit freeze with Equifax, Experian, and TransUnion.</li>
                  </ol>
                </article>

                <article className="card-surface">
                  <span className="overline">04 / DEVICE</span>
                  <h2 className="card-heading" style={{ fontSize: 20 }}>Sweep Your Device</h2>
                  <ol className="steps-list">
                    <li>Remove unfamiliar browser extensions and recently installed profiles.</li>
                    <li>Uninstall any remote-desktop tools (e.g., AnyDesk, TeamViewer) a caller asked you to add.</li>
                    <li>Run a full OS security scan and install pending system updates.</li>
                  </ol>
                </article>

                <article className="card-surface">
                  <span className="overline">05 / IDENTITY</span>
                  <h2 className="card-heading" style={{ fontSize: 20 }}>Guard Your Identity</h2>
                  <ol className="steps-list">
                    <li>If you shared an SSN or ID photo, file a report at IdentityTheft.gov.</li>
                    <li>Set up a one-year fraud alert and request an IRS Identity Protection PIN.</li>
                    <li>Monitor bank statements and credit reports for unfamiliar accounts.</li>
                  </ol>
                </article>

                <article className="card-surface">
                  <span className="overline">06 / REPORT</span>
                  <h2 className="card-heading" style={{ fontSize: 20 }}>Report &amp; Block</h2>
                  <ol className="steps-list">
                    <li>Forward phishing texts to 7726 (SPAM) and mark phishing emails in your inbox.</li>
                    <li>File a report with reportfraud.ftc.gov and ic3.gov for financial losses.</li>
                    <li>Block the sender’s number, email, and social handle across all platforms.</li>
                  </ol>
                </article>
              </div>
            </div>
          </section>
        )}

        {activePage === 'lab' && (
          <section className="band-canvas" aria-labelledby="lab-title">
            <div className="container">
              <h1 id="lab-title" className="display-xl">
                Two-Layer Defense
              </h1>
              <p className="card-sub" style={{ marginBottom: 28 }}>
                Three-stage automated triage running at the edge with zero server storage.
              </p>
              <EdgeTriage />
            </div>
          </section>
        )}

        {activePage === 'about' && (
          <section className="band-canvas" aria-labelledby="about-title">
            <div className="container">
              <h1 id="about-title" className="display-xl">About unScam</h1>
              <p className="card-sub" style={{ maxWidth: '70ch', marginBottom: 28 }}>
                unScam helps people spot digital scams before they take the bait. It checks suspicious messages, links, emails, fake offers, and social-engineering tricks, then explains the risk and the safest next step.
              </p>

              <div className="grid-cards" style={{ marginBottom: 24 }}>
                <article className="card-surface">
                  <span className="overline">WHAT IT DOES</span>
                  <h2 className="card-heading" style={{ fontSize: 20 }}>Check, explain, protect</h2>
                  <ul className="signal-list">
                    <li>Gives a clear risk score and verdict.</li>
                    <li>Shows why a message looks risky.</li>
                    <li>Gives plain next steps (what to do, what not to do).</li>
                    <li>Includes a Play mode to practice spotting scams.</li>
                  </ul>
                </article>

                <article className="card-surface">
                  <span className="overline">PRIVACY</span>
                  <h2 className="card-heading" style={{ fontSize: 20 }}>Private by default</h2>
                  <ul className="signal-list">
                    <li>No account needed.</li>
                    <li>No message history stored.</li>
                    <li>Shared results do not include the original message.</li>
                  </ul>
                </article>

                <article className="card-surface">
                  <span className="overline">DEPLOYMENT &amp; LINKS</span>
                  <h2 className="card-heading" style={{ fontSize: 20 }}>Use it / view it</h2>
                  <p style={{ color: 'var(--gq-ink-soft)', marginBottom: 14 }}>
                    Live app and source code:
                  </p>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <a className="btn-primary" href="https://unscam.pages.dev" target="_blank" rel="noopener noreferrer">Open Live App</a>
                    <a className="btn-secondary" href="https://github.com/z99wE/unscam" target="_blank" rel="noopener noreferrer">View Source Code</a>
                  </div>
                  <p style={{ marginTop: 14, fontSize: 13, color: 'var(--gq-ink-muted)' }}>
                    Deployment: Cloudflare Pages (live at unscam.pages.dev).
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
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'center', fontSize: 13 }}>
            <a className="footer-link" href="https://unscam.pages.dev" target="_blank" rel="noopener noreferrer">Live app</a>
            <a className="footer-link" href="https://github.com/z99wE/unscam" target="_blank" rel="noopener noreferrer">Source code</a>
          </div>
          <p style={{ margin: 0, color: 'var(--gq-ink-muted)', fontSize: 13 }}>
            Spot scams before you click. Private by default.
          </p>
        </div>
      </footer>
    </>
  );
}

export default App;
