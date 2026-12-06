import { MODEL_INFO } from '../lib/classifier';

interface HeroProps {
  guardCount: number;
  patternCount: number;
}

export function Hero({ guardCount, patternCount }: HeroProps) {
  const accuracy = `${(MODEL_INFO.holdoutAccuracy * 100).toFixed(1)}%`;

  return (
    <section className="hero-canvas" aria-labelledby="hero-title">
      <div className="hero-inner">
        <div className="hero-copy">
          <p className="hero-eyebrow">AI Scam Shield</p>
          <h1 id="hero-title" className="hero-title">
            Stop a scam before it costs you.
          </h1>
          <p className="hero-subtitle">
            Paste the message, email, offer or link you are unsure about — or drop in a screenshot
            or photo. unScam reads text, links and image provenance like a fraud analyst, in
            multiple languages, and tells you exactly what to do next. It also helps before the
            scam lands: use the pre-scam shield to decide what to do in the moment.
          </p>
          <div className="hero-actions">
            <a href="#scanner" className="btn-primary">
              Check a message
            </a>
            <a href="#how-it-works" className="btn-secondary">
              How it works
            </a>
          </div>
        </div>

        <aside className="hero-telemetry" aria-label="How unScam protects you">
          <div className="telemetry-grid">
            <div className="telemetry-stat">
              <div className="telemetry-value">&lt; 5 ms</div>
              <div className="telemetry-label">Deterministic edge check</div>
            </div>
            <div className="telemetry-stat">
              <div className="telemetry-value">0</div>
              <div className="telemetry-label">Messages or images stored</div>
            </div>
            <div className="telemetry-stat">
              <div className="telemetry-value">0</div>
              <div className="telemetry-label">Image pixels uploaded</div>
            </div>
            <div className="telemetry-stat">
              <div className="telemetry-value">{accuracy}</div>
              <div className="telemetry-label">Distilled model, held-out accuracy</div>
            </div>
          </div>
          <p className="telemetry-footnote">
            A {MODEL_INFO.parameters.toLocaleString()}-parameter model trained on{' '}
            {MODEL_INFO.examples} labelled examples ships with the app, alongside{' '}
            {guardCount + patternCount} auditable impersonation and fraud rules. It carries extra
            depth for India digital-payment, UPI, KYC and bank-impersonation scams. No per-check AI
            bill, and nothing is written to a database. Image provenance is read in this tab — the
            pixels never move.
          </p>
        </aside>
      </div>
    </section>
  );
}
