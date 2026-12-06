import { History } from 'lucide-react';
import { relativeTime, verdictShort } from '../lib/format';
import type { ContentChannel, RiskVerdict, ScamAnalysisResult } from '../types/scam';

export interface HistoryEntry {
  id: string;
  preview: string;
  verdict: RiskVerdict;
  riskScore: number;
  at: number;
  /** Optional so the strip can render without the full payload. */
  result?: ScamAnalysisResult;
  content?: string;
  channel?: ContentChannel;
}

interface SessionHistoryProps {
  entries: HistoryEntry[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onClear: () => void;
}

export function SessionHistory({ entries, activeId, onSelect, onClear }: SessionHistoryProps) {
  if (entries.length === 0) return null;

  return (
    <section className="session-history" aria-labelledby="history-heading">
      <div className="session-history-head">
        <h2 id="history-heading" className="history-heading">
          <History size={15} aria-hidden="true" />
          This session
        </h2>
        <button type="button" className="link-button" onClick={onClear}>
          Clear <span className="sr-only">this session’s checks</span>
        </button>
      </div>
      <nav aria-label="Recent checks in this session">
        <ul className="history-list">
          {entries.map((entry) => {
            const active = entry.id === activeId;
            return (
              <li key={entry.id}>
                <button
                  type="button"
                  className={`history-chip history-${entry.verdict}${active ? ' history-active' : ''}`}
                  onClick={() => onSelect(entry.id)}
                  aria-current={active ? 'true' : undefined}
                >
                  <span className="history-preview">{entry.preview}</span>
                  <span className="history-meta" aria-hidden="true">
                    {verdictShort(entry.verdict)} · {entry.riskScore} · {relativeTime(entry.at)}
                  </span>
                  <span className="sr-only">
                    {` — ${verdictShort(entry.verdict)}, risk ${entry.riskScore} out of 100, ${relativeTime(entry.at)}`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <p className="history-note">
        Kept in memory for this tab only. Nothing is saved after you close it.
      </p>
    </section>
  );
}
