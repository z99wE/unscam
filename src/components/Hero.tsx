import { ArrowRight, Sparkles } from 'lucide-react';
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
            Paste the message, email, offer, or link you are unsure about. unScam reads it the way
            a fraud analyst would — the link structure, the sender’s tricks, the language scammers
            reuse — then tells you exactly what to do next.
          </p>
          <div className="hero-actions">
            <a href="#scanner" className="btn-primary">
              <Sparkles size={18} aria-hidden="true" />
              Check a message
            </a>
            <a href="#how-it-works" className="btn-secondary">
              How it works
              <ArrowRight size={16} aria-hidden="true" />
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
              <div className="telemetry-label">Messages stored on a server</div>
            </div>
            <div className="telemetry-stat">
              <div className="telemetry-value">{guardCount + patternCount}</div>
              <div className="telemetry-label">Impersonation and fraud rules</div>
            </div>
            <div className="telemetry-stat">
              <div className="telemetry-value">{accuracy}</div>
              <div className="telemetry-label">
                Distilled model, held-out accuracy
              </div>
            </div>
          </div>
          <p className="telemetry-footnote">
            A {MODEL_INFO.parameters.toLocaleString()}-parameter model trained on{' '}
            {MODEL_INFO.examples} labelled examples ships with the app and scores every check
            locally. No per-check AI bill, and nothing is written to a database.
          </p>
        </aside>
      </div>
    </section>
  );
}
