import { MODEL_INFO } from '../lib/classifier';

interface HeroProps {
  guardCount: number;
  patternCount: number;
}

const TRAILS = [
  { label: 'UPI collect trap', angle: -18, len: 220 },
  { label: 'Fake KYC link', angle: 18, len: 280 },
  { label: 'Digital arrest threat', angle: 52, len: 200 },
  { label: 'OTP theft', angle: 86, len: 250 },
  { label: 'Lookalike domain', angle: 120, len: 180 },
  { label: 'Courier fee scam', angle: 152, len: 240 },
];

export function Hero({ guardCount, patternCount }: HeroProps) {
  const accuracy = `${(MODEL_INFO.holdoutAccuracy * 100).toFixed(1)}%`;

  return (
    <section className="hero-canvas hero-v2" aria-labelledby="hero-title">
      <div className="hero-inner hero-v2-inner">
        <div className="hero-copy hero-v2-copy">
          <p className="hero-eyebrow hero-reveal" style={{ animationDelay: '40ms' }}>
            AI Scam Shield
          </p>
          <h1 id="hero-title" className="hero-title hero-v2-title hero-reveal" style={{ animationDelay: '100ms' }}>
            Stop a scam
            <span className="hero-title-accent">before it costs you.</span>
          </h1>
          <h2 className="hero-kicker hero-reveal" style={{ animationDelay: '160ms' }}>
            Check a message, link, or screenshot in milliseconds.
          </h2>
          <p className="hero-subtitle hero-v2-subtitle hero-reveal" style={{ animationDelay: '220ms' }}>
            Paste a suspicious message, email, fake offer, website link, or screenshot. unScam spots
            phishing and pressure tricks, explains why it looks risky, and gives you clear next
            steps before you click, pay, or reply.
          </p>
          <div className="hero-actions hero-reveal" style={{ animationDelay: '280ms' }}>
            <a href="#scanner" className="btn-primary">
              Check a message
            </a>
            <a href="#how-it-works" className="btn-secondary">
              See how it works
            </a>
          </div>
          <div className="hero-proof hero-reveal" style={{ animationDelay: '340ms' }}>
            <span>{accuracy} holdout accuracy</span>
            <span className="hero-proof-dot" aria-hidden="true" />
            <span>{guardCount + patternCount} fraud rules</span>
            <span className="hero-proof-dot" aria-hidden="true" />
            <span>Messages, links &amp; screenshots</span>
          </div>
        </div>

        <div className="hero-visual hero-reveal" style={{ animationDelay: '180ms' }} aria-hidden="true">
          <div className="scan-dial">
            <div className="scan-dial-glow" />
            <div className="scan-dial-ring scan-dial-ring-outer" />
            <div className="scan-dial-ring scan-dial-ring-mid" />
            <div className="scan-dial-ring scan-dial-ring-inner" />
            <div className="scan-dial-core">
              <div className="scan-dial-core-label">RISK SCAN</div>
              <div className="scan-dial-core-value">LIVE</div>
              <div className="scan-dial-core-sub">checks as you paste</div>
            </div>
            <div className="scan-sweep" />
            {TRAILS.map((t) => (
              <div
                key={t.label}
                className="scan-trail"
                style={{ transform: `rotate(${t.angle}deg)` }}
              >
                <span className="scan-trail-line" style={{ width: `${t.len}px` }} />
                <span className="scan-trail-dot" />
                <span className="scan-trail-label">{t.label}</span>
              </div>
            ))}
            <div className="scan-ticks">
              {Array.from({ length: 24 }).map((_, i) => (
                <span key={i} className="scan-tick" style={{ transform: `rotate(${i * 15}deg)` }} />
              ))}
            </div>
          </div>
          <p className="scan-caption">
            Spots the trick before the click.
          </p>
        </div>
      </div>

      <div className="hero-bottom hero-reveal" style={{ animationDelay: '420ms' }}>
        <div className="hero-bottom-stat">
          <span className="hero-bottom-value">&lt; 5 ms</span>
          <span className="hero-bottom-label">Edge verdict</span>
        </div>
        <div className="hero-bottom-stat">
          <span className="hero-bottom-value">0</span>
          <span className="hero-bottom-label">Messages stored</span>
        </div>
        <div className="hero-bottom-stat">
          <span className="hero-bottom-value">$0</span>
          <span className="hero-bottom-label">Per check</span>
        </div>
        <div className="hero-bottom-stat">
          <span className="hero-bottom-value">{MODEL_INFO.parameters.toLocaleString()}</span>
          <span className="hero-bottom-label">Model parameters</span>
        </div>
      </div>
    </section>
  );
}
