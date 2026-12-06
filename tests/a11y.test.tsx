import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Scanner } from '../src/components/Scanner';
import { VerdictPanel } from '../src/components/VerdictPanel';
import { AttackPath } from '../src/components/AttackPath';
import { SessionHistory } from '../src/components/SessionHistory';
import { SharedVerdictCard } from '../src/components/SharedVerdictCard';
import { AnalysisTrace } from '../src/components/AnalysisTrace';
import { OriginCheck, OriginReport } from '../src/components/OriginCheck';
import type { AttackPlaybook, ScamAnalysisResult } from '../src/types/scam';
import type { ImageProvenance } from '../src/lib/provenance';

const PLAYBOOK: AttackPlaybook = {
  name: 'Credential-theft kill chain',
  furthestStage: 'extraction',
  stages: [
    { id: 'hook', label: 'Hook', active: false, count: 0 },
    { id: 'trust', label: 'Borrowed trust', active: true, count: 1 },
    { id: 'pressure', label: 'Pressure', active: true, count: 1 },
    { id: 'extraction', label: 'Extraction', active: true, count: 1 },
  ],
  tactics: [
    {
      id: 'credential-harvest',
      label: 'Credential harvest',
      description: 'The goal is a one-time code.',
      stage: 'extraction',
      weight: 30,
      signalIds: ['rule-otp-share'],
      counter: 'Never type a credential into a page you reached from a message.',
    },
  ],
};

const RESULT: ScamAnalysisResult = {
  verdict: 'scam',
  riskScore: 88,
  confidence: 'high',
  scamType: 'Credential Phishing',
  summary: 'The message imitates your bank and asks for a one-time code.',
  signals: [
    {
      id: 'rule-otp-share',
      category: 'credential',
      severity: 'critical',
      title: 'One-time code request',
      evidence: 'send me the code',
      explanation: 'A code is the key to your account.',
      scoreImpact: 32,
      advice: 'Never share a code.',
    },
  ],
  urls: [],
  actionableSteps: ['Do not reply.', 'Open your bank app directly.'],
  safeReplyDraft: 'I will contact my bank directly.',
  engine: 'edge-forensics',
  latencyMs: 4,
  engineVersion: '2.1.0',
  modelScore: 94,
  modelConfidence: 'high',
  modelVersion: 'linear-hashed-2026.12',
  playbook: PLAYBOOK,
};

function buttonsWithoutType(html: string): string[] {
  return (html.match(/<button\b[^>]*>/g) ?? []).filter((tag) => !/type="(?:button|submit|reset)"/.test(tag));
}

function assertNoImagesWithoutAlt(html: string) {
  for (const tag of html.match(/<img\b[^>]*>/g) ?? []) {
    expect(tag).toMatch(/alt="[^"]*"/);
  }
}

function assertNoPositiveTabIndex(html: string) {
  for (const match of html.matchAll(/tabindex="(-?\d+)"/g)) {
    expect(Number(match[1])).toBeLessThanOrEqual(0);
  }
}

describe('accessible markup', () => {
  it('groups the channel radios in a fieldset with a legend', () => {
    const html = renderToStaticMarkup(
      <Scanner
        content=""
        channel="auto"
        mode="text"
        loading={false}
        onContentChange={() => undefined}
        onChannelChange={() => undefined}
        onModeChange={() => undefined}
        onImageReport={() => undefined}
        hasImageReport={false}
        onSubmit={() => undefined}
        onClear={() => undefined}
      />
    );

    expect(html).toMatch(/<fieldset[^>]*class="mode-fieldset"/);
    expect(html).toMatch(/<legend[^>]*>What are you checking\?<\/legend>/);
    expect((html.match(/name="scan-mode"/g) ?? []).length).toBe(2);
    expect(html).toMatch(/<fieldset[^>]*class="channel-fieldset"/);
    expect(html).toMatch(/<legend[^>]*>Where did this arrive\?<\/legend>/);
    // Two input-mode radios plus five delivery-channel radios.
    expect((html.match(/type="radio"/g) ?? []).length).toBe(7);
    expect((html.match(/name="channel"/g) ?? []).length).toBe(5);
    expect(html).toMatch(/<textarea[^>]*id="scam-input"/);
    expect(html).toMatch(/aria-describedby="scam-input-hint"/);
    assertNoImagesWithoutAlt(html);
    assertNoPositiveTabIndex(html);
    expect(buttonsWithoutType(html)).toEqual([]);
  });

  it('announces the verdict and exposes the score as a progress bar', () => {
    const html = renderToStaticMarkup(
      <VerdictPanel
        status="ready"
        result={RESULT}
        notice={null}
        content="hello"
        onReset={() => undefined}
      />
    );

    expect(html).toMatch(/<progress[^>]*aria-label="Risk score 88 out of 100"/);
    expect(html).toMatch(/role="status"/);

    expect(html).toMatch(/<section[^>]*id="verdict-panel"[^>]*tabindex="-1"/);
    expect(html).toContain('How the con is built');
    expect(html).toMatch(/aria-current="step"/);
    assertNoImagesWithoutAlt(html);
    assertNoPositiveTabIndex(html);
    expect(buttonsWithoutType(html)).toEqual([]);
  });

  it('renders the attack path as an ordered list with an announcement', () => {
    const html = renderToStaticMarkup(<AttackPath playbook={PLAYBOOK} />);
    expect(html).toMatch(/<ol[^>]*class="killchain"[^>]*aria-label="Attack stages detected in this message"/);
    expect(html).toMatch(/furthest stage reached/);
    expect(html).toMatch(/not detected/);
    expect(html).toMatch(/<h3[^>]*>How the con is built<\/h3>/);
  });

  it('labels session history buttons with verdict, score and preview', () => {
    const html = renderToStaticMarkup(
      <SessionHistory
        entries={[
          { id: '1', preview: 'Parcel held', verdict: 'scam', riskScore: 92, at: Date.now() },
        ]}
        activeId="1"
        onSelect={() => undefined}
        onClear={() => undefined}
      />
    );
    expect(html).toMatch(/<nav[^>]*aria-label="Recent checks in this session"/);
    // Visible text forms the accessible name (no aria-label override, which
    // Lighthouse flags as a visible-label/name mismatch); the score detail is
    // appended for screen readers in the same button.
    expect(html).toMatch(/history-preview">Parcel held</);
    expect(html).toMatch(/Scam, risk 92 out of 100/);
    expect(html).not.toMatch(/aria-label="Scam/);
    expect(html).toMatch(/aria-current="true"/);
    expect(buttonsWithoutType(html)).toEqual([]);
  });

  it('makes the shared verdict a labelled region with real buttons', () => {
    const html = renderToStaticMarkup(
      <SharedVerdictCard
        shared={{
          verdict: 'scam',
          riskScore: 88,
          scamType: 'Credential Phishing',
          confidence: 'high',
          signalTitles: ['One-time code request'],
          engineVersion: '2.1.0',
        }}
        onCheckOwn={() => undefined}
        onDismiss={() => undefined}
      />
    );
    expect(html).toMatch(/<section[^>]*aria-labelledby="shared-title"/);
    expect(html).toMatch(/<p[^>]*id="shared-title"/);
    expect(html).toContain('never the original message');
    expect(buttonsWithoutType(html)).toEqual([]);
  });


  it('offers image provenance with labelled controls', () => {
    const html = renderToStaticMarkup(<OriginCheck onReport={() => undefined} hasReport={false} />);
    expect(html).toContain('Drop a screenshot or photo');
    expect(html).toMatch(/accept="image\/jpeg,image\/png,image\/webp,image\/gif"/);
    expect(html).toMatch(/type="file"/);
    expect(html).toContain('Choose image');
    expect(html).toContain('checked in this tab');
    assertNoImagesWithoutAlt(html);
    assertNoPositiveTabIndex(html);
    expect(buttonsWithoutType(html)).toEqual([]);
  });

  it('presents a provenance result as a labelled article with no colour-only meaning', () => {
    const report: ImageProvenance = {
      kind: 'ai-generated',
      confidence: 'high',
      headline: 'Looks AI-generated — Midjourney metadata',
      summary: 'This 1024×1024 file still carries a Midjourney signature.',
      format: 'png',
      mime: 'image/png',
      bytes: 2048,
      dimensions: { width: 1024, height: 1024 },
      generator: 'Midjourney',
      signals: [
        {
          id: 'generator-midjourney',
          severity: 'high',
          title: 'Generator signature: Midjourney',
          evidence: 'Software\u0000Midjourney',
          explanation: 'The file contains a tool signature.',
        },
      ],
      limitations: ['Read entirely in your browser.'],
    };
    const html = renderToStaticMarkup(<OriginReport report={report} previewUrl={null} onReset={() => undefined} />);

    expect(html).toMatch(/<article[^>]*aria-labelledby="[^"]+"/);
    expect(html).toMatch(/<h3[^>]*>Looks AI-generated/);
    expect(html).toContain('high confidence');
    expect(html).toMatch(/<dt>Generator<\/dt>/);
    expect(html).toContain('What this cannot tell you');
    expect(html).toContain('Read entirely in your browser.');
    assertNoImagesWithoutAlt(html);
    expect(buttonsWithoutType(html)).toEqual([]);
  });

  it('shows the analysis trace as an ordered list including skipped stages', () => {
    const html = renderToStaticMarkup(
      <AnalysisTrace
        stages={[
          { id: 'screen', label: 'Quick screen', ms: 1, ran: true, note: 'Distilled model and links' },
          { id: 'forensics', label: 'Deep read', ms: 3, ran: true, note: 'Rule pack and scoring' },
          { id: 'explain', label: 'Explanation', ms: 0, ran: false, note: 'Skipped — risk below threshold' },
        ]}
      />
    );

    expect(html).toMatch(/<h3[^>]*>How this was checked<\/h3>/);
    expect(html).toMatch(/<ol[^>]*class="trace-list"/);
    expect(html).toContain('skipped');
    expect(html).toContain('Skipped — risk below threshold');
    expect(html).not.toMatch(/trace-skipped[^>]*aria-hidden/);
  });

  it('renders an empty-state result without interactive ambiguity', () => {
    const html = renderToStaticMarkup(
      <VerdictPanel status="idle" result={null} notice={null} content="" onReset={() => undefined} />
    );
    expect(html).toContain('Your verdict appears here');
    expect(html).not.toMatch(/<progress/);
    assertNoImagesWithoutAlt(html);
  });
});
