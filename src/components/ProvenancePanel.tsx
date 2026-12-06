import { OriginReport, type ImageReport } from './OriginCheck';

interface ProvenancePanelProps {
  report: ImageReport | null;
  onReset: () => void;
}

/**
 * The right-hand result card for image checks. Keeping the report out of the
 * drop zone means the scanner card stays a fixed shape and the result appears
 * exactly where a text verdict does, including on narrow screens.
 */
export function ProvenancePanel({ report, onReset }: ProvenancePanelProps) {
  if (!report) {
    return (
      <section className="physical-card verdict-card" aria-label="Image provenance result">
        <h2 className="card-heading">Provenance appears here</h2>
        <p className="card-sub">Drop an image and unScam reads what the file itself claims:</p>
        <ul className="empty-list">
          <li>Camera make and model from EXIF, when the file still has it.</li>
          <li>Editor software and AI-generator signatures written into metadata.</li>
          <li>C2PA content credentials and IPTC synthetic-media claims.</li>
        </ul>
        <div className="callout-neutral">
          <p className="callout-label">Privacy</p>
          <p>
            The file is read in this tab and never uploaded. Metadata can be stripped or forged, so
            this is evidence about origin — not proof that the picture is real or fake.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section
      id="provenance-panel"
      className="physical-card verdict-card"
      aria-label="Image provenance result"
      tabIndex={-1}
    >
      <OriginReport report={report.report} previewUrl={report.previewUrl} onReset={onReset} />
    </section>
  );
}
