import { useEffect, useState } from 'react';

interface StoryFrame {
  id: string;
  timecode: string;
  overline: string;
  title: string;
  body: string;
  metric: string;
  image: string;
}

const FRAMES: StoryFrame[] = [
  {
    id: 'f1',
    timecode: '00:00 — 00:03',
    overline: 'SCENE 01 • THE THREAT',
    title: 'Scammers weaponize speed and urgency.',
    body: 'Fake bank texts, Punycode lookalike domains, and crypto seed-phrase traps trick people in seconds.',
    metric: '10,000+ daily phishing variants',
    image: '/assets/chrome-hook.jpg',
  },
  {
    id: 'f2',
    timecode: '00:03 — 00:06',
    overline: 'SCENE 02 • EDGE FORENSICS',
    title: 'Zero-cost detection in under 5 ms.',
    body: 'Our deterministic engine runs at the Cloudflare edge—catching typosquatting, @ credential masks, and hidden Unicode.',
    metric: '< 5 ms • $0 per scan',
    image: '/assets/edge-blade.jpg',
  },
  {
    id: 'f3',
    timecode: '00:06 — 00:09',
    overline: 'SCENE 03 • PRIVACY FIRST',
    title: 'Sensitive numbers stripped before AI.',
    body: 'Card numbers and SSNs are redacted at the edge before behavioral reasoning explains why content is risky.',
    metric: 'Zero server-side storage',
    image: '/assets/encrypted-cube.jpg',
  },
  {
    id: 'f4',
    timecode: '00:09 — 00:12',
    overline: 'SCENE 04 • ACTIONABLE SHIELD',
    title: 'Clear verdict and safe next steps.',
    body: 'Every scan returns a 0–100 risk score, highlighted evidence, and a one-click safe refusal script.',
    metric: '132 automated tests passing',
    image: '/assets/firewall-gate.jpg',
  },
];

export function StoryStoryboard() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % FRAMES.length);
    }, 3200);
    return () => clearInterval(timer);
  }, [playing]);

  const frame = FRAMES[activeIdx] ?? FRAMES[0]!;

  return (
    <div className="storyboard-shell">
      <div className="storyboard-stage">
        <div className="storyboard-copy">
          <span className="overline">{frame.overline}</span>
          <h2 className="card-heading" style={{ fontSize: 28, color: '#ffffff' }}>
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

      <div className="storyboard-controls">
        <button
          type="button"
          className="sample-chip"
          onClick={() => setPlaying((p) => !p)}
        >
          {playing ? 'Pause' : 'Play'}
        </button>

        <div className="storyboard-frames" role="tablist" aria-label="Story Frames">
          {FRAMES.map((f, idx) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={idx === activeIdx}
              className="channel-tab"
              aria-pressed={idx === activeIdx}
              onClick={() => {
                setActiveIdx(idx);
                setPlaying(false);
              }}
            >
              {f.timecode}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
