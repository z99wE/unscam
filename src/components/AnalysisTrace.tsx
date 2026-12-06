import type { AnalysisStage } from '../types/scam';

interface AnalysisTraceProps {
  stages: AnalysisStage[];
}

/**
 * The receipt for a check.
 *
 * unScam runs a cheap, deterministic pass first and only escalates to a paid
 * language model when the first pass finds something worth explaining. Showing
 * that trace keeps the "skipped" decision auditable instead of hidden behind a
 * spinner — and it tells the user exactly how much work their answer cost.
 */
export function AnalysisTrace({ stages }: AnalysisTraceProps) {
  if (stages.length === 0) return null;

  return (
    <section className="analysis-trace" aria-labelledby="trace-heading">
      <h3 id="trace-heading" className="trace-heading">
        How this was checked
      </h3>
      <ol className="trace-list">
        {stages.map((stage) => (
          <li key={stage.id} className={`trace-item ${stage.ran ? 'trace-ran' : 'trace-skipped'}`}>
            <span className="trace-icon" aria-hidden="true">
              {stage.ran ? '✓' : '–'}
            </span>
            <span className="trace-label">{stage.label}</span>
            <span className="trace-note">{stage.note}</span>
            <span className="trace-time">{stage.ran ? `${stage.ms} ms` : 'skipped'}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
