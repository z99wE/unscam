interface HeaderProps {
  aiConfigured: boolean;
  offline: boolean;
  engineVersion: string;
}

export function Header({ aiConfigured: _aiConfigured, offline }: HeaderProps) {
  const statusTone = offline ? 'warn' : 'ok';
  const statusText = offline ? 'Works offline' : 'Ready to check';

  return (
    <header className="top-nav">
      <div className="nav-inner">
        <a href="#top" className="brand" aria-label="unScam home">
          <span className="brand-badge" aria-hidden="true">
            uS
          </span>
          <span className="brand-word">unScam</span>
        </a>

        <nav className="nav-links" aria-label="Primary">
          <a href="#scanner">Check a message</a>
          <a href="#how-it-works">How it works</a>
          <a href="#safety">Safety</a>
        </nav>

        <p className={`nav-status nav-status-${statusTone}`}>
          <span className="status-dot" aria-hidden="true" />
          {statusText}
        </p>
      </div>
    </header>
  );
}
