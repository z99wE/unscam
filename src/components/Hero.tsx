import { MODEL_INFO } from '../lib/classifier';
import { GlassCoins } from './GlassCoins';

interface HeroProps {
  guardCount: number;
  patternCount: number;
}

export function Hero({ guardCount, patternCount }: HeroProps) {
  const accuracy = `${(MODEL_INFO.holdoutAccuracy * 100).toFixed(1)}%`;

  return (
    <section className="hero-canvas hero-v2" aria-labelledby="hero-title">
      <div className="hero-inner hero-v2-inner">
        <div className="hero-copy hero-v2-copy">
          <p className="hero-eyebrow hero-reveal" style={{ animationDelay: '40ms' }}>
            AI scam shield
          </p>
          <h1 id="hero-title" className="hero-title hero-v2-title hero-reveal" style={{ animationDelay: '100ms' }}>
            Know the scam
            <span className="hero-title-accent">before it knows you.</span>
          </h1>
          <p className="hero-kicker hero-reveal" style={{ animationDelay: '160ms' }}>
            Check a message, link, or screenshot in milliseconds.
          </p>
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
            <span>{guardCount + patternCount} fraud signals</span>
            <span className="hero-proof-dot" aria-hidden="true" />
            <span>Messages, links &amp; screenshots</span>
          </div>
        </div>

        <div className="hero-visual hero-reveal" style={{ animationDelay: '180ms' }}>
          <GlassCoins />
        </div>
      </div>

      <div className="hero-bottom hero-reveal" style={{ animationDelay: '420ms' }}>
        <div className="hero-bottom-stat">
          <span className="hero-bottom-value">&lt; 5 ms</span>
          <span className="hero-bottom-label">Fast check</span>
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
          <span className="hero-bottom-value">4</span>
          <span className="hero-bottom-label">Scam types covered</span>
        </div>
      </div>
    </section>
  );
}
