import { useEffect, useState } from 'react';

interface PipelineStep {
  num: string;
  title: string;
  lines: string[];
}

const PIPELINE_STEPS: PipelineStep[] = [
  {
    num: '1',
    title: '1. Real scam examples',
    lines: ['Collected a large set of scam and safe messages', 'SMS, email, links, and fake offers', 'Built a strong starting library'],
  },
  {
    num: '2',
    title: '2. Hard cases first',
    lines: ['Bank/KYC/payment traps', 'Urgent threats and fake support', 'Lookalike websites and tricky messages'],
  },
  {
    num: '3',
    title: '3. Clear decisions',
    lines: ['Picked the most useful examples', 'Marked what makes each one risky', 'Turned patterns into clear signals'],
  },
  {
    num: '4',
    title: '4. Tough practice',
    lines: ['Added tricky new scam examples', 'Improved confusing safe-vs-scam cases', 'Stress-tested the checker'],
  },
  {
    num: '5',
    title: '5. Made it fast and light',
    lines: ['Kept what worked best', 'Made it small enough to run instantly', 'Ready for everyday use'],
  },
  {
    num: '6',
    title: '6. Ready for everyone',
    lines: ['Checks messages in milliseconds', 'Free to use, no account needed', 'Carefully tested before launch'],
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
        Fast checks. Clear reasons. $0 per user. No message stored.
      </div>
    </div>
  );
}
