export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <span className="brand-badge" aria-hidden="true">
            uS
          </span>
          <span className="brand-word">unScam</span>
        </div>
        <p className="footer-line">
          An AI scam shield for phishing texts, fake offers, fraudulent sites, social engineering
          and suspicious images. Text is scored at the edge; images are read in your browser.
          Runs on Cloudflare Pages.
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
