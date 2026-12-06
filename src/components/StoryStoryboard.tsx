import { useEffect, useState } from 'react';

interface PipelineStep {
  num: string;
  title: string;
  lines: string[];
}

const PIPELINE_STEPS: PipelineStep[] = [
  {
    num: '1',
    title: '1. Public Threat Corpus',
    lines: ['515k+ scam & phishing rows', 'SMS + email + URL datasets', '177k unique source library'],
  },
  {
    num: '2',
    title: '2. Hard-Case Selection',
    lines: ['UPI / KYC & bank traps', 'Hinglish & digital-arrest lures', 'Lookalike domains & threats'],
  },
  {
    num: '3',
    title: '3. Structured Decision Layer',
    lines: ['Distills 1,425 highest-signal rows', 'Extracts exact risk indicators', 'Maps to 0–100 severity'],
  },
  {
    num: '4',
    title: '4. Adversarial Stress Loop',
    lines: ['205 synthetic + 72 refined', '207 decisions + 137 adversarial', 'Offline hardened batches'],
  },
  {
    num: '5',
    title: '5. Model Distillation',
    lines: ['Trains & evaluates edge weights', 'Selects highest-precision model', 'Zero bloat, <50 KB footprint'],
  },
  {
    num: '6',
    title: '6. Frozen Edge Runtime',
    lines: ['Runs in <5 ms at the edge', '$0 per user, zero runtime keys', '132 automated tests passing'],
  },
];

export function StoryStoryboard() {
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % PIPELINE_STEPS.length);
    }, 2200);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="storyboard-shell" aria-live="polite">
      <div className="grid-cards" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18 }}>
        {PIPELINE_STEPS.map((step, idx) => {
          const isActive = idx === activeIdx;
          return (
            <article
              key={step.num}
              style={{
                background: isActive ? 'rgba(244, 62, 1, 0.12)' : '#000000',
                border: isActive ? '1.5px solid var(--gq-orange)' : '1px solid var(--gq-hairline)',
                borderRadius: 'var(--radius-md)',
                padding: 20,
                transition: 'border-color 0.3s ease, background-color 0.3s ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <span
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: '50%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 13,
                    fontWeight: 600,
                    background: isActive ? 'var(--gq-orange)' : 'var(--gq-hairline)',
                    color: '#ffffff',
                  }}
                >
                  {step.num}
                </span>
                <h2 style={{ margin: 0, fontSize: 17, fontWeight: 500, color: '#ffffff' }}>
                  {step.title}
                </h2>
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--gq-ink-soft)', fontSize: 14, display: 'grid', gap: 4 }}>
                {step.lines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              {isActive && (
                <div
                  style={{
                    marginTop: 10,
                    fontFamily: 'var(--font-mono)',
                    fontSize: 11,
                    letterSpacing: '1px',
                    color: 'var(--gq-orange)',
                  }}
                >
                  ACTIVE STAGE
                </div>
              )}
            </article>
          );
        })}
      </div>

      <div
        style={{
          marginTop: 20,
          padding: '12px 16px',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--gq-hairline)',
          background: '#000000',
          fontFamily: 'var(--font-mono)',
          fontSize: 12,
          color: 'var(--gq-ink-soft)',
        }}
      >
        Runtime: Frozen Edge Model + Deterministic Forensics | $0 per user | Zero external API keys required
      </div>
    </div>
  );
}
