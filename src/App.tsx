import { useEffect, useMemo, useState } from 'react';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { Scanner } from './components/Scanner';
import { VerdictPanel } from './components/VerdictPanel';
import { SessionHistory, type HistoryEntry } from './components/SessionHistory';
import { SharedVerdictCard } from './components/SharedVerdictCard';
import { HowItWorks } from './components/HowItWorks';
import { Footer } from './components/Footer';
import { useHealth } from './hooks/useHealth';
import { useScan } from './hooks/useScan';
import { brandCount } from './lib/brands';
import { patternCount } from './lib/patterns';
import { ENGINE_VERSION } from './lib/forensics';
import { verdictLabel } from './lib/format';
import { readSharedVerdict, type SharedVerdict } from './lib/share';
import type { ContentChannel, ScamAnalysisResult } from './types/scam';

const MAX_HISTORY = 5;

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function previewOf(content: string): string {
  const compact = content.replace(/\s+/g, ' ').trim();
  return compact.length > 64 ? `${compact.slice(0, 63)}…` : compact;
}

function clearShareHash() {
  if (typeof window === 'undefined') return;
  if (window.location.hash.startsWith('#v=')) {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  }
}

export function App() {
  const { health, offline } = useHealth();
  const { status, result, notice, scan, reset } = useScan();

  const [content, setContent] = useState('');
  const [channel, setChannel] = useState<ContentChannel>('auto');
  const [useAi, setUseAi] = useState(true);

  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<ScamAnalysisResult | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [shared, setShared] = useState<SharedVerdict | null>(() =>
    typeof window === 'undefined' ? null : readSharedVerdict(window.location.hash)
  );
  const [lastScanned, setLastScanned] = useState<{ content: string; channel: ContentChannel }>({
    content: '',
    channel: 'auto',
  });

  // Record every completed scan once, keyed on the result object identity.
  useEffect(() => {
    if (!result) return;
    const entry: HistoryEntry = {
      id: makeId(),
      preview: previewOf(lastScanned.content),
      verdict: result.verdict,
      riskScore: result.riskScore,
      at: Date.now(),
      result,
      content: lastScanned.content,
      channel: lastScanned.channel,
    };
    setActiveId(entry.id);
    setHistory((previous) => [entry, ...previous].slice(0, MAX_HISTORY));
    // Intentionally keyed on the result object only — lastScanned was captured with it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  // Announce the new verdict and move focus to it, so keyboard and screen
  // reader users land on the answer instead of hunting for it.
  const activeResult = viewing ?? result;
  useEffect(() => {
    if (!activeResult) return;
    setAnnouncement(
      `Analysis complete. ${verdictLabel(activeResult.verdict)}, risk ${activeResult.riskScore} out of 100, ${activeResult.scamType}.`
    );
    const panel = document.getElementById('verdict-panel');
    panel?.focus();
  }, [activeResult]);

  // Support opening a verdict shared in the URL fragment.
  useEffect(() => {
    const onHashChange = () => setShared(readSharedVerdict(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const aiAvailable = health ? health.aiConfigured : !offline;

  const aiReason = useMemo(() => {
    if (offline) return 'Offline — the edge engine runs in your browser.';
    if (!health) return 'Checking AI availability…';
    if (!health.aiConfigured) return 'Edge verdict only — no API key configured.';
    return `On · ${health.model}`;
  }, [health, offline]);

  const handleScan = () => {
    const trimmed = content.trim();
    if (!trimmed) return;
    clearShareHash();
    setShared(null);
    setViewing(null);
    setActiveId(null);
    setLastScanned({ content: trimmed, channel });
    void scan({ content: trimmed, channel, useAi: useAi && aiAvailable });
  };

  const handleClear = () => {
    setContent('');
    setViewing(null);
    setActiveId(null);
    reset();
  };

  const handleSelectHistory = (id: string) => {
    const entry = history.find((item) => item.id === id);
    if (!entry?.result) return;
    setViewing(entry.result);
    if (entry.content) setContent(entry.content);
    if (entry.channel) setChannel(entry.channel);
    setActiveId(id);
  };

  const handleClearHistory = () => {
    setHistory([]);
    setActiveId(null);
    setViewing(null);
  };

  const dismissShared = (focusScanner: boolean) => {
    setShared(null);
    clearShareHash();
    if (focusScanner) document.getElementById('scam-input')?.focus();
  };

  return (
    <>
      <a href="#scanner" className="skip-link">
        Skip to the scam scanner
      </a>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <Header
        aiConfigured={Boolean(health?.aiConfigured)}
        offline={offline}
        engineVersion={health?.engineVersion ?? ENGINE_VERSION}
      />

      <main id="top">
        <Hero guardCount={brandCount()} patternCount={patternCount()} />

        <section id="scanner" className="workspace-section" aria-label="Scam scanner">
          <div className="workspace-container">
            {shared && (
              <SharedVerdictCard
                shared={shared}
                onCheckOwn={() => dismissShared(true)}
                onDismiss={() => dismissShared(false)}
              />
            )}

            <div className="scanner-column">
              <Scanner
                content={content}
                channel={channel}
                useAi={useAi}
                aiAvailable={aiAvailable}
                aiReason={aiReason}
                loading={status === 'loading'}
                onContentChange={setContent}
                onChannelChange={setChannel}
                onUseAiChange={setUseAi}
                onSubmit={handleScan}
                onClear={handleClear}
              />
              <SessionHistory
                entries={history}
                activeId={activeId}
                onSelect={handleSelectHistory}
                onClear={handleClearHistory}
              />
            </div>

            <VerdictPanel
              status={viewing ? 'ready' : status}
              result={viewing ?? result}
              notice={viewing ? null : notice}
              content={content}
              onReset={handleClear}
            />
          </div>
        </section>

        <HowItWorks />
      </main>

      <Footer />
    </>
  );
}

export default App;
