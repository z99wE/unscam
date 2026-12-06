import { MODEL_INFO } from '../lib/classifier';

const STEPS = [
  {
    number: '01',
    title: 'It reads the message like a con',
    body: `unScam looks for the moves scammers use: fake urgency, borrowed trust, suspicious links, payment traps, and requests for OTPs or personal details. It has learned from ${MODEL_INFO.examples.toLocaleString()} real and scam examples.`,
  },
  {
    number: '02',
    title: 'It checks the risky details',
    body: 'Links, website names, sender clues, and the words in the message are checked for impersonation, lookalike domains, hidden tricks, and known scam patterns. The risky parts are pointed out, not just scored.',
  },
  {
    number: '03',
    title: 'It explains the risk clearly',
    body: 'You get a plain-English verdict: what this looks like, why it feels risky, and what the scam is trying to make you do. No guesswork, no jargon.',
  },
  {
    number: '04',
    title: 'It tells you what to do next',
    body: 'Every result ends with safe next steps — pause, verify, block, report, or proceed carefully. The goal is simple: help you make the safer decision before any damage is done.',
  },
];

export function HowItWorks() {
  return (
    <section className="content-section section-on-cream" id="how-it-works" aria-labelledby="how-heading">
      <div className="section-inner">
        <p className="eyebrow">How it works</p>
        <h2 id="how-heading" className="section-heading">
          Not just a warning. A clear answer.
        </h2>
        <p className="section-lede">
          unScam checks suspicious messages, links, fake offers, and social-engineering tricks,
          then explains the risk in plain language so you know what to do next.
        </p>

        <ol className="steps-grid">
          {STEPS.map((step) => (
            <li key={step.number} className="step-card">
              <p className="step-number" aria-hidden="true">
                {step.number}
              </p>
              <h3 className="step-title">{step.title}</h3>
              <p className="step-body">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
