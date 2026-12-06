import { useEffect, useState } from 'react';

interface StoryFrame {
  id: string;
  step: string;
  title: string;
  body: string;
  metric: string;
  image: string;
}

const FRAMES: StoryFrame[] = [
  {
    id: 'f1',
    step: '01 / EDGE FORENSICS',
    title: 'Zero-cost detection in under 5 ms.',
    body: 'Scans Punycode homographs, @ credential masks, raw IP links, and 16+ brand lookalikes right at the Cloudflare edge.',
    metric: '< 5 ms • $0 per scan',
    image: '/assets/edge-blade.jpg',
  },
  {
    id: 'f2',
    step: '02 / PII REDACTION',
    title: 'Sensitive numbers stripped automatically.',
    body: 'Card numbers and SSNs are redacted at the edge before any behavioral reasoning runs.',
    metric: 'Zero server-side storage',
    image: '/assets/encrypted-cube.jpg',
  },
  {
    id: 'f3',
    step: '03 / BEHAVIORAL ANALYSIS',
    title: 'Plain-English risk explanations.',
    body: 'Exposes artificial urgency, gift-card demands, and crypto seed-phrase traps with exact evidence.',
    metric: '0–100 risk scoring',
    image: '/assets/chrome-hook.jpg',
  },
  {
    id: 'f4',
    step: '04 / ACTIONABLE SHIELD',
    title: 'Clear next steps and safe refusal.',
    body: 'Every scan delivers tailored guidance and a one-click safe refusal script, backed by 132 automated tests.',
    metric: '132/132 tests passing',
    image: '/assets/firewall-gate.jpg',
  },
];

export function StoryStoryboard() {
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % FRAMES.length);
    }, 3200);
    return () => clearInterval(timer);
  }, []);

  const frame = FRAMES[activeIdx] ?? FRAMES[0]!;

  return (
    <div className="storyboard-shell" aria-live="polite">
      <div className="storyboard-stage">
        <div className="storyboard-copy">
          <span className="overline">{frame.step}</span>
          <h2 className="card-heading" key={frame.id} style={{ fontSize: 28, color: '#ffffff' }}>
            {frame.title}
          </h2>
          <p style={{ fontSize: 15, color: 'var(--gq-ink-soft)', margin: '0 0 18px' }}>
            {frame.body}
          </p>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--gq-orange)' }}>
            {frame.metric}
          </div>
        </div>

        <div className="storyboard-visual">
          <img src={frame.image} alt={frame.title} />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginTop: 12 }}>
        {FRAMES.map((f, idx) => (
          <div
            key={f.id}
            style={{
              height: 3,
              borderRadius: 999,
              background: idx === activeIdx ? 'var(--gq-orange)' : 'var(--gq-hairline)',
              transition: 'background-color 0.3s ease',
            }}
          />
        ))}
      </div>
    </div>
  );
}
