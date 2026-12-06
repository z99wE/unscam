import { MODEL_INFO } from '../lib/classifier';

const STEPS = [
  {
    number: '01',
    title: 'Distilled model, on device',
    body: `A ${MODEL_INFO.parameters.toLocaleString()}-parameter classifier trained offline on ${MODEL_INFO.examples} labelled scams and legitimate messages ships with the app. It scores ${(MODEL_INFO.holdoutAccuracy * 100).toFixed(1)}% on held-out examples and runs in the browser or at the edge — no per-check API call.`,
  },
  {
    number: '02',
    title: 'Deterministic forensics',
    body: 'The URL, its domain, and the message text are checked against brand-impersonation, homoglyph, redaction and fraud-pattern rules. Rules are auditable, instant, and can escalate risk that the model missed.',
  },
  {
    number: '03',
    title: 'The playbook, not just a score',
    body: 'Findings are arranged into the con’s actual structure — hook, borrowed trust, pressure, extraction — with the one move that breaks each lever. You learn the pattern instead of trusting a black box.',
  },
  {
    number: '04',
    title: 'Image provenance, in the tab',
    body: 'Drop a screenshot or photo and unScam reads what the file itself claims: camera EXIF, editor software, generator signatures and C2PA content credentials. The pixels never leave the browser, and a stripped file is reported as unclear — never accused.',
  },
  {
    number: '05',
    title: 'Frozen explanation, on the edge',
    body: 'The verdict, summary and next steps come from the frozen distilled model and rule evidence running on Cloudflare. No external model call, no per-check bill, and nothing leaves the edge.',
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="section-band" aria-labelledby="how-title">
      <div className="section-inner">
        <h2 id="how-title" className="section-heading">
          A teacher, not a subscription
        </h2>
        <p className="section-sub">
          The expensive model is used offline to label data and explain edge cases. What ships is a
          tiny distilled student that costs nothing to run — on the Cloudflare free tier, or entirely
          in your browser.
        </p>

        <div className="step-grid">
          {STEPS.map((step) => (
            <article key={step.title} className="step-card">
              <p className="step-number" aria-hidden="true">
                {step.number}
              </p>
              <h3 className="step-title">{step.title}</h3>
              <p className="step-body">{step.body}</p>
            </article>
          ))}
        </div>

        <div className="safety-grid" id="safety">
          <article className="safety-card">
            <h3 className="safety-title">No database, no profiles</h3>
            <p className="safety-body">
              Messages are analysed in memory and discarded; images are read from your own disk and
              never uploaded. There is no account, no server-side history, and no analytics on what
              you paste.
            </p>
          </article>
          <article className="safety-card">
            <h3 className="safety-title">Redaction before inference</h3>
            <p className="safety-body">
              Card numbers (checksum-validated), government IDs, emails, phone numbers, IBANs,
              wallet addresses and embedded URL logins are replaced with placeholders first.
            </p>
          </article>
          <article className="safety-card">
            <h3 className="safety-title">Sharing without a server</h3>
            <p className="safety-body">
              A shared verdict lives in the URL fragment, which browsers never send to the server.
              The link carries the score and top red flags — never the original message.
            </p>
          </article>
          <article className="safety-card">
            <h3 className="safety-title">Limits, stated plainly</h3>
            <p className="safety-body">
              unScam cannot see the page behind a link, verify a sender, recover money, or prove an
              image is authentic from metadata alone. It is a fast second opinion — your bank and the
              official app are still the source of truth.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
