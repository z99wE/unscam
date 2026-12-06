import { useEffect, useState } from 'react';

interface TriageStage {
  id: string;
  badge: string;
  title: string;
  description: string;
  checks: string[];
}

const TRIAGE_STAGES: TriageStage[] = [
  {
    id: 'l1',
    badge: 'LAYER 1 • < 5 MS',
    title: 'Edge Forensics',
    description: 'Deterministic structural inspection at the edge before any external call.',
    checks: [
      '16+ brand impersonation guards (Levenshtein)',
      'Punycode (xn--) & Cyrillic homograph detection',
      '@ credential-masking & raw IP URLs',
      'Zero-width invisible character checks',
    ],
  },
  {
    id: 'l2',
    badge: 'LAYER 2 • PII-SAFE',
    title: 'Behavioral Analysis',
    description: 'Deep social-engineering scoring with automatic PII redaction.',
    checks: [
      'Automatic card & SSN pattern stripping',
      'Artificial urgency & suspension threats',
      'Gift-card, wire & advance-fee lures',
      'Crypto seed-phrase & 2FA interception traps',
    ],
  },
  {
    id: 'l3',
    badge: 'LAYER 3 • ZERO STORAGE',
    title: 'Actionable Verdict',
    description: 'Instant 0–100 risk score with highlighted evidence and safe next steps.',
    checks: [
      'Plain-English risk explanation',
      'Exact evidence snippets highlighted',
      'One-click safe refusal script',
      'Graceful offline fallback',
    ],
  },
];

export function EdgeTriage() {
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % TRIAGE_STAGES.length);
    }, 2400);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="grid-cards" aria-live="polite">
      {TRIAGE_STAGES.map((stage, idx) => {
        const isActive = idx === activeIdx;
        return (
          <article
            key={stage.id}
            className="card-surface"
            style={{
              borderColor: isActive ? 'var(--gq-orange)' : 'var(--gq-hairline)',
              boxShadow: isActive ? '0 0 0 1px var(--gq-orange)' : 'none',
              transition: 'border-color 0.3s ease, box-shadow 0.3s ease',
            }}
          >
            <span className="overline">{stage.badge}</span>
            <h2 className="card-heading" style={{ fontSize: 20 }}>
              {stage.title}
            </h2>
            <p style={{ fontSize: 14, color: 'var(--gq-ink-muted)', marginBottom: 14 }}>
              {stage.description}
            </p>
            <ul className="steps-list" style={{ fontSize: 13 }}>
              {stage.checks.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            {isActive && (
              <div
                style={{
                  marginTop: 14,
                  fontFamily: 'var(--font-mono)',
                  fontSize: 11,
                  letterSpacing: '1px',
                  color: 'var(--gq-orange)',
                }}
              >
                TRIAGE ACTIVE
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
