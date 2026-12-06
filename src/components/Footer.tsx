import { Shield } from 'lucide-react';

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <span className="brand-badge" aria-hidden="true">
            <Shield size={16} strokeWidth={2.5} />
          </span>
          <span>unScam</span>
        </div>
        <p className="footer-line">
          An AI scam shield for phishing texts, fake offers, fraudulent sites and social
          engineering. Runs on Cloudflare Pages, edge-first.
        </p>
        <p className="footer-fineprint">
          If you have already sent money, call your bank immediately, then report it at{' '}
          <a href="https://reportfraud.ftc.gov" rel="noreferrer noopener" target="_blank">
            reportfraud.ftc.gov
          </a>
          . In the US, forward scam texts to 7726.
        </p>
      </div>
    </footer>
  );
}
