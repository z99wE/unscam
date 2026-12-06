import { useCallback, useRef, useState } from 'react';
import { runEdgeForensics } from '../lib/forensics';
import type { ContentChannel, ScamAnalysisResult } from '../types/scam';

export interface ScanInput {
  content: string;
  channel: ContentChannel;
  useAi: boolean;
}

export type ScanStatus = 'idle' | 'loading' | 'ready';

interface ScanState {
  status: ScanStatus;
  result: ScamAnalysisResult | null;
  /** Non-fatal explanation, e.g. "served locally because the API was down". */
  notice: string | null;
}

function isResult(value: unknown): value is ScamAnalysisResult {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<ScamAnalysisResult>;
  return (
    (candidate.verdict === 'safe' || candidate.verdict === 'suspicious' || candidate.verdict === 'scam') &&
    typeof candidate.riskScore === 'number' &&
    Array.isArray(candidate.signals)
  );
}

export function useScan() {
  const [state, setState] = useState<ScanState>({ status: 'idle', result: null, notice: null });
  const abortRef = useRef<AbortController | null>(null);

  const runLocal = useCallback((input: ScanInput, reason: string) => {
    const local = runEdgeForensics(input.content, input.channel);
    setState({
      status: 'ready',
      result: { ...local, aiNote: reason },
      notice: reason,
    });
  }, []);

  const scan = useCallback(
    async (input: ScanInput) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setState({ status: 'loading', result: null, notice: null });

      try {
        const response = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
          signal: controller.signal,
        });

        const payload: unknown = await response.json().catch(() => null);

        if (!response.ok) {
          const message =
            payload && typeof payload === 'object' && typeof (payload as { error?: unknown }).error === 'string'
              ? (payload as { error: string }).error
              : `Analysis API returned ${response.status}.`;
          runLocal(input, `${message} Showing the local edge result instead.`);
          return;
        }

        if (!isResult(payload)) {
          runLocal(input, 'The API response could not be read. Showing the local edge result instead.');
          return;
        }

        setState({ status: 'ready', result: payload, notice: null });
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        runLocal(
          input,
          'Network unavailable — analysed locally in your browser. Nothing was uploaded.'
        );
      }
    },
    [runLocal]
  );

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setState({ status: 'idle', result: null, notice: null });
  }, []);

  return { ...state, scan, reset };
}
