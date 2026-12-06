import { describe, expect, it } from 'vitest';
import {
  buildShareUrl,
  decodeSharedVerdict,
  encodeSharedVerdict,
  readSharedVerdict,
  toSharedVerdict,
} from '../src/lib/share';
import type { ScamAnalysisResult } from '../src/types/scam';

function result(overrides: Partial<ScamAnalysisResult> = {}): ScamAnalysisResult {
  return {
    verdict: 'scam',
    riskScore: 90,
    confidence: 'high',
    scamType: 'Brand Impersonation',
    summary: 'This message imitates a bank.',
    signals: [
      {
        id: 'rule-deadline',
        category: 'urgency',
        severity: 'medium',
        title: 'Artificial deadline',
        evidence: 'within 24 hours',
        explanation: 'A countdown is used to rush you.',
        scoreImpact: 14,
      },
      {
        id: 'url-lookalike',
        category: 'impersonation',
        severity: 'high',
        title: 'Lookalike domain',
        evidence: 'chase-verify.xyz',
        explanation: 'The domain imitates Chase.',
        scoreImpact: 30,
      },
    ],
    urls: [],
    actionableSteps: ['Do not click.'],
    engine: 'edge-forensics',
    latencyMs: 3,
    engineVersion: '2.1.0',
    ...overrides,
  };
}

/** Encode an arbitrary object the same way the client does. */
function rawEncode(value: unknown): string {
  const text = JSON.stringify(value);
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

describe('verdict sharing', () => {
  it('round-trips a real analysis result', () => {
    const original = result();
    const encoded = encodeSharedVerdict(original);
    const decoded = decodeSharedVerdict(encoded);

    expect(decoded).not.toBeNull();
    expect(decoded?.verdict).toBe('scam');
    expect(decoded?.riskScore).toBe(90);
    expect(decoded?.scamType).toBe('Brand Impersonation');
    expect(decoded?.confidence).toBe('high');
    expect(decoded?.signalTitles).toEqual(['Artificial deadline', 'Lookalike domain']);
    expect(decoded?.engineVersion).toBe('2.1.0');
  });

  it('keeps only the top four positive signals', () => {
    const signals = Array.from({ length: 8 }, (_, index) => ({
      id: `rule-${index}`,
      category: 'urgency' as const,
      severity: 'medium' as const,
      title: `Signal ${index}`,
      evidence: 'x',
      explanation: 'x',
      scoreImpact: 10,
    }));
    const shared = toSharedVerdict(result({ signals }));
    expect(shared.signalTitles).toHaveLength(4);
  });

  it('never carries the original message text', () => {
    const encoded = encodeSharedVerdict(result());
    const decoded = decodeSharedVerdict(encoded);
    expect(JSON.stringify(decoded)).not.toMatch(/within 24 hours/i);
  });

  it('emits a URL that puts the payload in the fragment, not the query', () => {
    const url = buildShareUrl(result(), 'https://unscam.app', '/');
    expect(url.startsWith('https://unscam.app/#v=')).toBe(true);
    expect(url).not.toContain('?');
  });

  it('reads a payload out of a location hash', () => {
    const encoded = encodeSharedVerdict(result({ verdict: 'suspicious', riskScore: 45 }));
    const shared = readSharedVerdict(`#v=${encoded}`);
    expect(shared?.verdict).toBe('suspicious');
    expect(shared?.riskScore).toBe(45);
  });

  it('returns null for a hash with no payload', () => {
    expect(readSharedVerdict('')).toBeNull();
    expect(readSharedVerdict('#scanner')).toBeNull();
  });

  it('rejects malformed, truncated and non-JSON payloads', () => {
    expect(decodeSharedVerdict('not-base64!!')).toBeNull();
    expect(decodeSharedVerdict('')).toBeNull();
    expect(decodeSharedVerdict(rawEncode('hello'))).toBeNull();
    expect(decodeSharedVerdict(rawEncode({ v: 'scam' }))).toBeNull();
  });

  it('rejects unknown verdicts and confidence values', () => {
    const base = { v: 'scam', s: 80, t: 'Type', c: 'high', g: [], e: '2.1.0' };
    expect(decodeSharedVerdict(rawEncode({ ...base, v: 'definitely' }))).toBeNull();
    expect(decodeSharedVerdict(rawEncode({ ...base, c: 'certain' }))).toBeNull();
  });

  it('clamps a hand-edited score into 0–100', () => {
    const base = { v: 'scam', t: 'Type', c: 'high', g: [], e: '2.1.0' };
    expect(decodeSharedVerdict(rawEncode({ ...base, s: 9999 }))?.riskScore).toBe(100);
    expect(decodeSharedVerdict(rawEncode({ ...base, s: -50 }))?.riskScore).toBe(0);
  });

  it('drops non-string signal titles instead of trusting them', () => {
    const base = { v: 'scam', s: 80, t: 'Type', c: 'high', e: '2.1.0' };
    const decoded = decodeSharedVerdict(rawEncode({ ...base, g: [42, '<b>x</b>', null, 'Fine'] }));
    expect(decoded?.signalTitles).toEqual(['<b>x</b>', 'Fine']);
  });

  it('rejects oversized fragments before decoding', () => {
    expect(decodeSharedVerdict('a'.repeat(2000))).toBeNull();
  });
});
