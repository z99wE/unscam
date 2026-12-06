const PROMISES = [
  {
    title: 'Clear reason, not just a score',
    body: 'Every check explains what looks risky, which trick is being used, and what the message is trying to make you do.',
  },
  {
    title: 'Safe next steps',
    body: 'You get plain guidance: pause, verify through an official source, block, report, or proceed carefully.',
  },
  {
    title: 'Private by default',
    body: 'No account. No saved message history. Screenshot checks stay on your device. Shared links do not include the original message.',
  },
];

export function Safety() {
  return (
    <section className="content-section section-on-cream" id="safety" aria-labelledby="safety-heading">
      <div className="section-inner">
        <p className="eyebrow">Safe decisions</p>
        <h2 id="safety-heading" className="section-heading">
          Made for the moment before you click.
        </h2>
        <p className="section-lede">
          Scam messages, fake websites, suspicious emails, and too-good-to-be-true offers are designed
          to rush you. unScam slows the moment down and gives you a clear, safer choice.
        </p>
        <div className="steps-grid">
          {PROMISES.map((item) => (
            <article key={item.title} className="step-card">
              <h3 className="step-title">{item.title}</h3>
              <p className="step-body">{item.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
