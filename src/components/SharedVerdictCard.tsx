import { AlertTriangle, ShieldAlert, ShieldCheck, Sparkles } from 'lucide-react';
import { verdictLabel } from '../lib/format';
import type { SharedVerdict } from '../lib/share';

interface SharedVerdictCardProps {
  shared: SharedVerdict;
  onCheckOwn: () => void;
  onDismiss: () => void;
}

function Icon({ verdict }: { verdict: SharedVerdict['verdict'] }) {
  if (verdict === 'scam') return <ShieldAlert size={22} aria-hidden="true" />;
  if (verdict === 'suspicious') return <AlertTriangle size={22} aria-hidden="true" />;
  return <ShieldCheck size={22} aria-hidden="true" />;
}

/**
 * Someone opened a shared link. We show only the compact verdict — never the
 * original message — and point them at running their own check.
 */
export function SharedVerdictCard({ shared, onCheckOwn, onDismiss }: SharedVerdictCardProps) {
  return (
    <section
      className={`shared-card shared-${shared.verdict}`}
      aria-labelledby="shared-title"
    >
      <div className="shared-icon">
        <Icon verdict={shared.verdict} />
      </div>
      <div className="shared-body">
        <p className="shared-kicker" id="shared-title">
          A verdict shared with you
        </p>
        <p className="shared-headline">
          {verdictLabel(shared.verdict)} · <strong>{shared.riskScore}/100</strong> · {shared.scamType}
        </p>
        {shared.signalTitles.length > 0 && (
          <ul className="shared-signals" aria-label="Main red flags in the shared verdict">
            {shared.signalTitles.map((title) => (
              <li key={title}>{title}</li>
            ))}
          </ul>
        )}
        <p className="shared-note">
          Shared links carry this summary only — never the original message. Run your own check
          before you trust or forward anything.
        </p>
        <div className="shared-actions">
          <button type="button" className="btn-primary" onClick={onCheckOwn}>
            <Sparkles size={16} aria-hidden="true" />
            Check my own message
          </button>
          <button type="button" className="btn-ghost" onClick={onDismiss}>
            Dismiss
          </button>
        </div>
      </div>
    </section>
  );
}
