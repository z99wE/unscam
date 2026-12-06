import { Shield } from 'lucide-react';

interface HeaderProps {
  aiConfigured: boolean;
  offline: boolean;
  engineVersion: string;
}

export function Header({ aiConfigured, offline, engineVersion }: HeaderProps) {
  const statusTone = offline ? 'warn' : aiConfigured ? 'ok' : 'edge';
  const statusText = offline
    ? 'Local engine'
    : aiConfigured
      ? 'Edge + AI online'
      : 'Edge engine online';

  return (
    <header className="top-nav">
      <div className="nav-inner">
        <a href="#top" className="brand" aria-label="unScam home">
          <span className="brand-badge" aria-hidden="true">
            <Shield size={18} strokeWidth={2.5} />
          </span>
          <span className="brand-word">unScam</span>
        </a>

        <nav className="nav-links" aria-label="Primary">
          <a href="#scanner">Scan</a>
          <a href="#how-it-works">How it works</a>
          <a href="#safety">Safety</a>
        </nav>

        <p className={`nav-status nav-status-${statusTone}`} title={`Engine v${engineVersion}`}>
          <span className="status-dot" aria-hidden="true" />
          {statusText}
        </p>
      </div>
    </header>
  );
}
